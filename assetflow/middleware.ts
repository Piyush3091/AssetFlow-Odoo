import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

// Central place for route -> allowed-roles mapping. Add new protected
// sections here rather than sprinkling role checks through pages.
const ROUTE_ROLES: { prefix: string; roles: string[] }[] = [
  { prefix: '/org-setup', roles: ['ADMIN'] },
  { prefix: '/reports', roles: ['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD'] },
  { prefix: '/audits', roles: ['ADMIN', 'ASSET_MANAGER'] },
  // Registration only — /assets (directory) and /assets/[id] (detail) stay
  // open to every role; this prefix matches /assets/new specifically.
  { prefix: '/assets/new', roles: ['ADMIN', 'ASSET_MANAGER'] },
];

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const role = req.nextauth.token?.role as string | undefined;

    const rule = ROUTE_ROLES.find((r) => pathname.startsWith(r.prefix));
    if (rule && (!role || !rule.roles.includes(role))) {
      return NextResponse.redirect(new URL('/dashboard?denied=1', req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
  }
);

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/org-setup/:path*',
    '/assets/:path*',
    '/allocations/:path*',
    '/bookings/:path*',
    '/maintenance/:path*',
    '/audits/:path*',
    '/reports/:path*',
    '/notifications/:path*',
  ],
};
