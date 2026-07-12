import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/require-role';

export async function GET() {
  const auth = await requireRole(['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD', 'EMPLOYEE']);
  if (auth instanceof NextResponse) return auth;

  const categories = await prisma.assetCategory.findMany({
    include: { _count: { select: { assets: true } } },
    orderBy: { name: 'asc' },
  });

  return NextResponse.json({ categories });
}

const createSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  customFields: z.record(z.union([z.string(), z.number(), z.boolean()])).optional(),
});

export async function POST(req: Request) {
  const auth = await requireRole(['ADMIN']);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  }

  const existing = await prisma.assetCategory.findUnique({ where: { name: parsed.data.name } });
  if (existing) {
    return NextResponse.json({ error: 'A category with this name already exists' }, { status: 409 });
  }

  const category = await prisma.assetCategory.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description,
      customFields: parsed.data.customFields ?? undefined,
    },
  });

  await prisma.activityLog.create({
    data: {
      actorId: auth.user.id,
      action: 'CATEGORY_CREATED',
      entityType: 'AssetCategory',
      entityId: category.id,
      details: { name: category.name },
    },
  });

  return NextResponse.json({ category }, { status: 201 });
}
