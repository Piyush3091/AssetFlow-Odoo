'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  Boxes,
  ArrowLeftRight,
  CalendarClock,
  Wrench,
  ClipboardCheck,
  BarChart3,
  Bell,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Keep in sync with middleware.ts ROUTE_ROLES. `roles: null` = all roles.
const NAV_ITEMS: { href: string; label: string; icon: typeof LayoutDashboard; roles: string[] | null }[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: null },
  { href: '/org-setup', label: 'Organization Setup', icon: Building2, roles: ['ADMIN'] },
  { href: '/assets', label: 'Assets', icon: Boxes, roles: null },
  { href: '/allocations', label: 'Allocations', icon: ArrowLeftRight, roles: null },
  { href: '/bookings', label: 'Resource Booking', icon: CalendarClock, roles: null },
  { href: '/maintenance', label: 'Maintenance', icon: Wrench, roles: null },
  { href: '/audits', label: 'Audits', icon: ClipboardCheck, roles: ['ADMIN', 'ASSET_MANAGER'] },
  { href: '/reports', label: 'Reports', icon: BarChart3, roles: ['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD'] },
  { href: '/notifications', label: 'Notifications', icon: Bell, roles: null },
];

export function SidebarNav({ role }: { role: string }) {
  const pathname = usePathname();

  return (
    <aside className="w-60 shrink-0 border-r border-border bg-surface flex flex-col">
      <div className="h-16 flex items-center px-5 border-b border-border">
        <span className="font-display font-semibold text-ink">AssetFlow</span>
      </div>
      <nav className="flex-1 p-3 space-y-0.5">
        {NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(role)).map((item) => {
          const active = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                active ? 'bg-brand-light text-brand' : 'text-ink-muted hover:bg-paper hover:text-ink'
              )}
            >
              <Icon size={16} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
