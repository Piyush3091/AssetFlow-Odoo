import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

/**
 * Gets the current session and enforces that the caller's role is in
 * `allowedRoles`. Returns either the session (success) or a NextResponse
 * error to return immediately (failure). Use like:
 *
 *   const auth = await requireRole(['ADMIN']);
 *   if (auth instanceof NextResponse) return auth;
 *   const session = auth;
 */
export async function requireRole(allowedRoles: string[]) {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  if (!allowedRoles.includes(session.user.role)) {
    return NextResponse.json({ error: 'Not authorized for this action' }, { status: 403 });
  }

  return session;
}
