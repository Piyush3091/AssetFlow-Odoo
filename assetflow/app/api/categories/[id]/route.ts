import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/require-role';

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().nullable().optional(),
  customFields: z.record(z.union([z.string(), z.number(), z.boolean()])).nullable().optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireRole(['ADMIN']);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  }

  const category = await prisma.assetCategory.update({
    where: { id: params.id },
    data: parsed.data,
  });

  await prisma.activityLog.create({
    data: {
      actorId: auth.user.id,
      action: 'CATEGORY_UPDATED',
      entityType: 'AssetCategory',
      entityId: category.id,
      details: parsed.data,
    },
  });

  return NextResponse.json({ category });
}
