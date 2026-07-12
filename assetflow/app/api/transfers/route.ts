import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/require-role';
import { requestTransfer, LifecycleError } from '@/lib/asset-lifecycle';

// GET /api/transfers — list transfer requests. Any authenticated role can
// view; the UI filters to "pending" for approvers and "mine" for requesters.
export async function GET(req: Request) {
  const auth = await requireRole(['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD', 'EMPLOYEE']);
  if (auth instanceof NextResponse) return auth;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');

  const where: Prisma.TransferRequestWhereInput = {};
  if (status) where.status = status as Prisma.TransferRequestWhereInput['status'];

  const transfers = await prisma.transferRequest.findMany({
    where,
    include: {
      asset: { select: { id: true, assetTag: true, name: true } },
      fromEmployee: { select: { id: true, name: true } },
      toEmployee: { select: { id: true, name: true } },
      approvedBy: { select: { id: true, name: true } },
    },
    orderBy: { requestedAt: 'desc' },
  });

  return NextResponse.json({ transfers });
}

const requestSchema = z.object({
  assetId: z.string().min(1, 'Asset is required'),
  toEmployeeId: z.string().min(1, 'Select who the asset should transfer to'),
});

// POST /api/transfers — raise a transfer request against a currently
// allocated asset. Any authenticated role can initiate (Employees "initiate
// return/transfer requests" per the role list); approval is separate.
export async function POST(req: Request) {
  const auth = await requireRole(['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD', 'EMPLOYEE']);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  }

  try {
    const transfer = await requestTransfer({
      assetId: parsed.data.assetId,
      toEmployeeId: parsed.data.toEmployeeId,
      requestedById: auth.user.id,
    });
    return NextResponse.json({ transfer }, { status: 201 });
  } catch (e) {
    if (e instanceof LifecycleError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }
}
