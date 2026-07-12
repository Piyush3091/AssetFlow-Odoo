import { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';

export const authOptions: NextAuthOptions = {
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
  },
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const employee = await prisma.employee.findUnique({
          where: { email: credentials.email.toLowerCase() },
        });

        if (!employee || employee.status !== 'ACTIVE') return null;

        const isValid = await bcrypt.compare(credentials.password, employee.passwordHash);
        if (!isValid) return null;

        return {
          id: employee.id,
          name: employee.name,
          email: employee.email,
          role: employee.role,
          departmentId: employee.departmentId,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        // @ts-expect-error - custom fields attached in authorize()
        token.role = user.role;
        // @ts-expect-error - custom fields attached in authorize()
        token.departmentId = user.departmentId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
        session.user.departmentId = token.departmentId as string | null;
      }
      return session;
    },
  },
};

// IMPORTANT (role-safety rule):
// Signup (see app/api/auth/signup/route.ts) always creates role = EMPLOYEE.
// The only place a role can change is Admin > Organization Setup > Employee
// Directory (promote to DEPARTMENT_HEAD / ASSET_MANAGER). No client input
// path other than that admin-only route may set `role`.
