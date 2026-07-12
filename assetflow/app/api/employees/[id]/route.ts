import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/require-role';

// This is the ONLY route in the app that can change an employee's `role`.
// Signup (app/api/auth/signup/route.ts) always creates EMPLOYEE and never
// accepts a role. Only an authenticated ADMIN can call this route, and only
// through the Employee Directory UI (Org Setup > Tab C).
const updateSchema = z.object({
  role: z.enum(['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD', 'EMPLOYEE']).optional(),
  departmentId: z.string().nullable().optional(),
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

  // Guard: an admin can't demote/deactivate themselves via this screen —
  // avoids accidentally locking yourself out of Org Setup.
  if (params.id === auth.user.id) {
    if (parsed.data.role && parsed.data.role !== 'ADMIN') {
      return NextResponse.json({ error: "You can't change your own role here" }, { status: 400 });
    }
    if (parsed.data.status === 'INACTIVE') {
      return NextResponse.json({ error: "You can't deactivate your own account" }, { status: 400 });
    }
  }

  const before = await prisma.employee.findUnique({
    where: { id: params.id },
    select: { role: true, status: true, departmentId: true },
  });

  const employee = await prisma.employee.update({
    where: { id: params.id },
    data: parsed.data,
    select: { id: true, name: true, email: true, role: true, status: true, departmentId: true },
  });

  await prisma.activityLog.create({
    data: {
      actorId: auth.user.id,
      action: 'EMPLOYEE_UPDATED',
      entityType: 'Employee',
      entityId: employee.id,
      details: { before, after: parsed.data },
    },
  });

  if (parsed.data.role && before?.role !== parsed.data.role) {
    await prisma.notification.create({
      data: {
        recipientId: employee.id,
        type: 'ROLE_CHANGED',
        message: `Your role was updated to ${parsed.data.role.replaceAll('_', ' ')}.`,
      },
    });
  }

  return NextResponse.json({ employee });
}
