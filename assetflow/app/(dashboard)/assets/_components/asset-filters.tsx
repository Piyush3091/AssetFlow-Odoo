'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';

const STATUSES = ['AVAILABLE', 'ALLOCATED', 'RESERVED', 'UNDER_MAINTENANCE', 'LOST', 'RETIRED', 'DISPOSED'];

interface Option {
  id: string;
  name: string;
}

interface InitialFilters {
  q?: string;
  category?: string;
  status?: string;
  department?: string;
  location?: string;
}

export function AssetFilters({
  categories,
  departments,
  initial = {},
}: {
  categories: Option[];
  departments: Option[];
  initial?: InitialFilters;
}) {
  const router = useRouter();

  const [q, setQ] = useState(initial.q ?? '');
  const [location, setLocation] = useState(initial.location ?? '');
  const [category, setCategory] = useState(initial.category ?? '');
  const [status, setStatus] = useState(initial.status ?? '');
  const [department, setDepartment] = useState(initial.department ?? '');

  function apply(e?: React.FormEvent) {
    e?.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (location.trim()) params.set('location', location.trim());
    if (category) params.set('category', category);
    if (status) params.set('status', status);
    if (department) params.set('department', department);
    router.push(`/assets${params.toString() ? `?${params}` : ''}`);
  }

  function clear() {
    setQ('');
    setLocation('');
    setCategory('');
    setStatus('');
    setDepartment('');
    router.push('/assets');
  }

  const hasFilters = q || location || category || status || department;

  return (
    <form onSubmit={apply} className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
      <div className="col-span-2 md:col-span-1">
        <label className="text-xs font-medium text-ink-muted mb-1.5 block">Search</label>
        <Input
          placeholder="Tag, serial, QR, or name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div>
        <label className="text-xs font-medium text-ink-muted mb-1.5 block">Category</label>
        <Select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
      </div>
      <div>
        <label className="text-xs font-medium text-ink-muted mb-1.5 block">Status</label>
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>
          ))}
        </Select>
      </div>
      <div>
        <label className="text-xs font-medium text-ink-muted mb-1.5 block">Department</label>
        <Select value={department} onChange={(e) => setDepartment(e.target.value)}>
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </Select>
      </div>
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="text-xs font-medium text-ink-muted mb-1.5 block">Location</label>
          <Input placeholder="e.g. Floor 2" value={location} onChange={(e) => setLocation(e.target.value)} />
        </div>
      </div>
      <div className="col-span-2 md:col-span-5 flex gap-2 justify-end">
        {hasFilters && (
          <Button type="button" variant="ghost" size="sm" onClick={clear}>
            Clear filters
          </Button>
        )}
        <Button type="submit" size="sm">Apply filters</Button>
      </div>
    </form>
  );
}
