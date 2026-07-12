import { prisma } from '@/lib/prisma';

// ---------------------------------------------------------------------------
// Central asset-lifecycle service.
//
// Every transition of Asset.status (and the AllocationRecord/TransferRequest
// rows that drive it) goes through here rather than being set directly from
// an API route. Phase 4 (this file) covers Allocate / Return / Transfer;
// Phases 6 (Maintenance) and 7 (Audits) call into the same module for their
// own transitions instead of duplicating the rules.
// ---------------------------------------------------------------------------

export class LifecycleError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function allocateAsset(params: {
  assetId: string;
  employeeId?: string | null;
  departmentId?: string | null;
  expectedReturnDate?: Date | null;
  actorId: string;
}) {
  const { assetId, employeeId, departmentId, expectedReturnDate, actorId } = params;

  if (!employeeId && !departmentId) {
    throw new LifecycleError('An employee or department is required to allocate an asset');
  }

  return prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findUnique({ where: { id: assetId } });
    if (!asset) throw new LifecycleError('Asset not found', 404);

    if (asset.status !== 'AVAILABLE') {
      // Surface who currently holds it so the caller can offer a Transfer
      // Request instead — this is the "currently held by Priya" rule.
      const current = await tx.allocationRecord.findFirst({
        where: { assetId, status: { in: ['ACTIVE', 'OVERDUE'] } },
        include: {
          employee: { select: { id: true, name: true } },
          department: { select: { id: true, name: true } },
        },
      });
      const holder = current?.employee?.name ?? current?.department?.name;
      throw new LifecycleError(
        holder
          ? `Currently held by ${holder}. Use Transfer Request instead.`
          : `Asset is not available (status: ${asset.status})`,
        409
      );
    }

    const allocation = await tx.allocationRecord.create({
      data: {
        assetId,
        employeeId: employeeId || undefined,
        departmentId: departmentId || undefined,
        expectedReturnDate: expectedReturnDate ?? undefined,
        status: 'ACTIVE',
      },
    });

    await tx.asset.update({ where: { id: assetId }, data: { status: 'ALLOCATED' } });

    await tx.activityLog.create({
      data: {
        actorId,
        action: 'ASSET_ALLOCATED',
        entityType: 'Asset',
        entityId: assetId,
        details: { allocationId: allocation.id, employeeId, departmentId },
      },
    });

    if (employeeId) {
      await tx.notification.create({
        data: {
          recipientId: employeeId,
          type: 'ASSET_ASSIGNED',
          message: `Asset ${asset.assetTag} — ${asset.name} has been allocated to you.`,
          payload: { assetId, allocationId: allocation.id },
        },
      });
    }

    return allocation;
  });
}

export async function returnAsset(params: {
  allocationId: string;
  conditionNote?: string | null;
  actorId: string;
}) {
  const { allocationId, conditionNote, actorId } = params;

  return prisma.$transaction(async (tx) => {
    const allocation = await tx.allocationRecord.findUnique({ where: { id: allocationId } });
    if (!allocation) throw new LifecycleError('Allocation not found', 404);
    if (allocation.status === 'RETURNED') {
      throw new LifecycleError('This allocation has already been returned', 409);
    }

    const updated = await tx.allocationRecord.update({
      where: { id: allocationId },
      data: {
        status: 'RETURNED',
        returnedAt: new Date(),
        returnConditionNote: conditionNote || undefined,
      },
    });

    await tx.asset.update({ where: { id: allocation.assetId }, data: { status: 'AVAILABLE' } });

    await tx.activityLog.create({
      data: {
        actorId,
        action: 'ASSET_RETURNED',
        entityType: 'Asset',
        entityId: allocation.assetId,
        details: { allocationId, conditionNote },
      },
    });

    return updated;
  });
}

export async function requestTransfer(params: {
  assetId: string;
  toEmployeeId: string;
  requestedById: string;
}) {
  const { assetId, toEmployeeId, requestedById } = params;

  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) throw new LifecycleError('Asset not found', 404);
  if (asset.status !== 'ALLOCATED') {
    throw new LifecycleError('Only currently allocated assets can be transferred', 409);
  }

  const activeAllocation = await prisma.allocationRecord.findFirst({
    where: { assetId, status: { in: ['ACTIVE', 'OVERDUE'] } },
  });
  if (!activeAllocation) throw new LifecycleError('No active allocation found for this asset', 409);
  if (activeAllocation.employeeId === toEmployeeId) {
    throw new LifecycleError('This employee already holds the asset', 409);
  }

  const existingPending = await prisma.transferRequest.findFirst({
    where: { assetId, status: 'REQUESTED' },
  });
  if (existingPending) {
    throw new LifecycleError('A transfer request is already pending for this asset', 409);
  }

  const transfer = await prisma.transferRequest.create({
    data: {
      assetId,
      allocationId: activeAllocation.id,
      fromEmployeeId: activeAllocation.employeeId,
      toEmployeeId,
      status: 'REQUESTED',
    },
  });

  await prisma.activityLog.create({
    data: {
      actorId: requestedById,
      action: 'TRANSFER_REQUESTED',
      entityType: 'Asset',
      entityId: assetId,
      details: { transferId: transfer.id, toEmployeeId },
    },
  });

  return transfer;
}

export async function resolveTransfer(params: {
  transferId: string;
  approve: boolean;
  approverId: string;
}) {
  const { transferId, approve, approverId } = params;

  return prisma.$transaction(async (tx) => {
    const transfer = await tx.transferRequest.findUnique({
      where: { id: transferId },
      include: { asset: true },
    });
    if (!transfer) throw new LifecycleError('Transfer request not found', 404);
    if (transfer.status !== 'REQUESTED') {
      throw new LifecycleError('This transfer request has already been resolved', 409);
    }

    if (!approve) {
      const rejected = await tx.transferRequest.update({
        where: { id: transferId },
        data: { status: 'REJECTED', approvedById: approverId, resolvedAt: new Date() },
      });
      await tx.activityLog.create({
        data: {
          actorId: approverId,
          action: 'TRANSFER_REJECTED',
          entityType: 'Asset',
          entityId: transfer.assetId,
          details: { transferId },
        },
      });
      return rejected;
    }

    // Close out the old allocation stint, open a new one for the incoming
    // holder — history stays append-only rather than mutating a row in place.
    if (transfer.allocationId) {
      await tx.allocationRecord.update({
        where: { id: transfer.allocationId },
        data: { status: 'RETURNED', returnedAt: new Date(), returnConditionNote: 'Returned via transfer' },
      });
    }

    const newAllocation = await tx.allocationRecord.create({
      data: { assetId: transfer.assetId, employeeId: transfer.toEmployeeId, status: 'ACTIVE' },
    });

    await tx.transferRequest.update({
      where: { id: transferId },
      data: { status: 'COMPLETED', approvedById: approverId, resolvedAt: new Date() },
    });

    await tx.asset.update({ where: { id: transfer.assetId }, data: { status: 'ALLOCATED' } });

    await tx.activityLog.create({
      data: {
        actorId: approverId,
        action: 'TRANSFER_APPROVED',
        entityType: 'Asset',
        entityId: transfer.assetId,
        details: { transferId, newAllocationId: newAllocation.id },
      },
    });

    await tx.notification.create({
      data: {
        recipientId: transfer.toEmployeeId,
        type: 'TRANSFER_APPROVED',
        message: `Transfer approved — ${transfer.asset.assetTag} ${transfer.asset.name} is now allocated to you.`,
        payload: { assetId: transfer.assetId, transferId },
      },
    });

    return newAllocation;
  });
}

// Lazily flags ACTIVE allocations past their expected return date as
// OVERDUE and notifies the current holder once. There's no scheduler in
// this stack, so this runs cheaply (only touches newly-crossed rows) at the
// top of the allocations list route/page instead of on a cron.
export async function syncOverdueAllocations() {
  const now = new Date();
  const dueForFlag = await prisma.allocationRecord.findMany({
    where: { status: 'ACTIVE', expectedReturnDate: { lt: now } },
    select: { id: true, employeeId: true, assetId: true, asset: { select: { assetTag: true, name: true } } },
  });

  if (dueForFlag.length === 0) return;

  await prisma.allocationRecord.updateMany({
    where: { id: { in: dueForFlag.map((a) => a.id) } },
    data: { status: 'OVERDUE' },
  });

  const notifiable = dueForFlag.filter((a): a is typeof a & { employeeId: string } => !!a.employeeId);
  if (notifiable.length > 0) {
    await prisma.notification.createMany({
      data: notifiable.map((a) => ({
        recipientId: a.employeeId,
        type: 'OVERDUE_RETURN' as const,
        message: `Overdue: ${a.asset.assetTag} — ${a.asset.name} was due back and is now overdue.`,
        payload: { assetId: a.assetId, allocationId: a.id },
      })),
    });
  }
}
