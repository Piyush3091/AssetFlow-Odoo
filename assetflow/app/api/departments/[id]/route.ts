import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/require-role';

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  parentId: z.string().nullable().optional(),
  headId: z.string().nullable().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireRole(['ADMIN']);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  }

  // Prevent a department from becoming its own parent/ancestor.
  if (parsed.data.parentId === params.id) {
    return NextResponse.json({ error: 'A department cannot be its own parent' }, { status: 400 });
  }

  const department = await prisma.department.update({
    where: { id: params.id },
    data: parsed.data,
  });

  await prisma.activityLog.create({
    data: {
      actorId: auth.user.id,
      action: 'DEPARTMENT_UPDATED',
      entityType: 'Department',
      entityId: department.id,
      details: parsed.data,
    },
  });

  return NextResponse.json({ department });
}
