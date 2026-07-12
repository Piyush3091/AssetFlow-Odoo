import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/require-role';
import { allocateAsset, syncOverdueAllocations, LifecycleError } from '@/lib/asset-lifecycle';

// GET /api/allocations — list allocation records. Any authenticated role can
// view (Employees see who holds what; the UI narrows "My Allocations"
// client-side from the same payload).
export async function GET(req: Request) {
  const auth = await requireRole(['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD', 'EMPLOYEE']);
  if (auth instanceof NextResponse) return auth;

  await syncOverdueAllocations();

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  const filter = searchParams.get('filter');
  const assetId = searchParams.get('assetId');
  const employeeId = searchParams.get('employeeId');

  const where: Prisma.AllocationRecordWhereInput = {};
  if (filter === 'overdue') {
    where.status = 'OVERDUE';
  } else if (status) {
    where.status = status as Prisma.AllocationRecordWhereInput['status'];
  }
  if (assetId) where.assetId = assetId;
  if (employeeId) where.employeeId = employeeId;

  const allocations = await prisma.allocationRecord.findMany({
    where,
    include: {
      asset: { select: { id: true, assetTag: true, name: true, status: true } },
      employee: { select: { id: true, name: true } },
      department: { select: { id: true, name: true } },
    },
    orderBy: { allocatedAt: 'desc' },
  });

  return NextResponse.json({ allocations });
}

const allocateSchema = z
  .object({
    assetId: z.string().min(1, 'Asset is required'),
    employeeId: z.string().optional(),
    departmentId: z.string().optional(),
    expectedReturnDate: z.string().optional(),
  })
  .refine((d) => d.employeeId || d.departmentId, {
    message: 'Select an employee or a department to allocate to',
  });

// POST /api/allocations — allocate an AVAILABLE asset to an employee or
// department. Matches "Asset Manager registers and allocates assets";
// Admin can do it too for demo/admin convenience.
export async function POST(req: Request) {
  const auth = await requireRole(['ADMIN', 'ASSET_MANAGER']);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const parsed = allocateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  }
  const data = parsed.data;

  try {
    const allocation = await allocateAsset({
      assetId: data.assetId,
      employeeId: data.employeeId || null,
      departmentId: data.departmentId || null,
      expectedReturnDate: data.expectedReturnDate ? new Date(data.expectedReturnDate) : null,
      actorId: auth.user.id,
    });
    return NextResponse.json({ allocation }, { status: 201 });
  } catch (e) {
    if (e instanceof LifecycleError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }
}
