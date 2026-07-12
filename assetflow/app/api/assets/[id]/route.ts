import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/require-role';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireRole(['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD', 'EMPLOYEE']);
  if (auth instanceof NextResponse) return auth;

  const asset = await prisma.asset.findUnique({
    where: { id: params.id },
    include: {
      category: true,
      department: true,
      registeredBy: { select: { id: true, name: true, email: true } },
      allocations: {
        orderBy: { allocatedAt: 'desc' },
        include: { employee: { select: { id: true, name: true } }, department: { select: { id: true, name: true } } },
      },
      maintenanceRequests: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!asset) {
    return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
  }

  return NextResponse.json({ asset });
}

// Editable, non-lifecycle fields only. `status` is deliberately excluded —
// it always transitions through the asset-lifecycle service (Phases 4/6/7),
// never a direct edit from this screen.
const updateSchema = z.object({
  name: z.string().min(2).optional(),
  categoryId: z.string().optional(),
  serialNumber: z.string().nullable().optional(),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED']).optional(),
  location: z.string().nullable().optional(),
  photoUrl: z.union([z.string().url(), z.literal('')]).nullable().optional(),
  documentUrls: z.array(z.string()).optional(),
  isBookable: z.boolean().optional(),
  departmentId: z.string().nullable().optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireRole(['ADMIN', 'ASSET_MANAGER']);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  }

  const existing = await prisma.asset.findUnique({ where: { id: params.id } });
  if (!existing) {
    return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
  }

  const data = parsed.data;
  const asset = await prisma.asset.update({
    where: { id: params.id },
    data: {
      ...data,
      photoUrl: data.photoUrl === '' ? null : data.photoUrl,
      documentUrls: data.documentUrls?.filter(Boolean),
    },
  });

  await prisma.activityLog.create({
    data: {
      actorId: auth.user.id,
      action: 'ASSET_UPDATED',
      entityType: 'Asset',
      entityId: asset.id,
      details: { changes: data },
    },
  });

  return NextResponse.json({ asset });
}
