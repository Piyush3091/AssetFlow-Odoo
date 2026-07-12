import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/require-role';

export async function GET() {
  const auth = await requireRole(['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD', 'EMPLOYEE']);
  if (auth instanceof NextResponse) return auth;

  const departments = await prisma.department.findMany({
    include: {
      head: { select: { id: true, name: true, email: true } },
      parent: { select: { id: true, name: true } },
      _count: { select: { employees: true, assets: true } },
    },
    orderBy: { name: 'asc' },
  });

  return NextResponse.json({ departments });
}

const createSchema = z.object({
  name: z.string().min(2),
  parentId: z.string().nullable().optional(),
  headId: z.string().nullable().optional(),
});

export async function POST(req: Request) {
  const auth = await requireRole(['ADMIN']);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  }

  const { name, parentId, headId } = parsed.data;

  const existing = await prisma.department.findFirst({ where: { name } });
  if (existing) {
    return NextResponse.json({ error: 'A department with this name already exists' }, { status: 409 });
  }

  const department = await prisma.department.create({
    data: { name, parentId: parentId || undefined, headId: headId || undefined },
  });

  await prisma.activityLog.create({
    data: {
      actorId: auth.user.id,
      action: 'DEPARTMENT_CREATED',
      entityType: 'Department',
      entityId: department.id,
      details: { name },
    },
  });

  return NextResponse.json({ department }, { status: 201 });
}
