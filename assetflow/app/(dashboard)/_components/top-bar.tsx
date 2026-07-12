'use client';

import { signOut } from 'next-auth/react';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  user: { name?: string | null; email?: string | null; role: string };
}

const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Admin',
  ASSET_MANAGER: 'Asset Manager',
  DEPARTMENT_HEAD: 'Department Head',
  EMPLOYEE: 'Employee',
};

export function TopBar({ user }: Props) {
  return (
    <header className="h-16 border-b border-border bg-surface flex items-center justify-end px-6 gap-4">
      <div className="text-right">
        <p className="text-sm font-medium text-ink leading-tight">{user.name}</p>
        <p className="text-xs text-ink-muted leading-tight">{ROLE_LABEL[user.role] ?? user.role}</p>
      </div>
      <Button variant="ghost" size="sm" onClick={() => signOut({ callbackUrl: '/login' })}>
        <LogOut size={14} />
        Sign out
      </Button>
    </header>
  );
}
