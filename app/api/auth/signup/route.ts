import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';

// Signup creates an EMPLOYEE account ONLY. There is no `role` field accepted
// here by design — role assignment happens exclusively via Admin >
// Organization Setup > Employee Directory (promote flow). This is the
// "realistic account creation, not self-assigned admin roles" requirement.
const signupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  departmentId: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid input' },
        { status: 400 }
      );
    }

    const { name, email, password, departmentId } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const existing = await prisma.employee.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists' }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const employee = await prisma.employee.create({
      data: {
        name,
        email: normalizedEmail,
        passwordHash,
        role: 'EMPLOYEE', // hard-coded — never trust client-provided role
        departmentId: departmentId || undefined,
      },
      select: { id: true, name: true, email: true, role: true },
    });

    return NextResponse.json({ employee }, { status: 201 });
  } catch (err) {
    console.error('Signup error:', err);
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
