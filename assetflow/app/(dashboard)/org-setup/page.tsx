'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { DepartmentsTab } from './_components/departments-tab';
import { CategoriesTab } from './_components/categories-tab';
import { EmployeesTab } from './_components/employees-tab';

const TABS = [
  { id: 'departments', label: 'Departments' },
  { id: 'categories', label: 'Asset Categories' },
  { id: 'employees', label: 'Employee Directory' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function OrgSetupPage() {
  const [tab, setTab] = useState<TabId>('departments');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-semibold text-ink">Organization Setup</h1>
        <p className="text-sm text-ink-muted">
          Master data everything else depends on. Admin only.
        </p>
      </div>

      <div className="border-b border-border flex gap-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors',
              tab === t.id
                ? 'border-brand text-brand'
                : 'border-transparent text-ink-muted hover:text-ink'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'departments' && <DepartmentsTab />}
      {tab === 'categories' && <CategoriesTab />}
      {tab === 'employees' && <EmployeesTab />}
    </div>
  );
}
