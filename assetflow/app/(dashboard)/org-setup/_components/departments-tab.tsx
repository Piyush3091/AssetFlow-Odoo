'use client';

import { useEffect, useState, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';

interface Employee {
  id: string;
  name: string;
  email: string;
}

interface Department {
  id: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
  head: Employee | null;
  parent: { id: string; name: string } | null;
  _count: { employees: number; assets: number };
}

export function DepartmentsTab() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', parentId: '', headId: '' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [deptRes, empRes] = await Promise.all([fetch('/api/departments'), fetch('/api/employees')]);
    const deptData = await deptRes.json();
    const empData = await empRes.json();
    setDepartments(deptData.departments ?? []);
    setEmployees(empData.employees ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const res = await fetch('/api/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name,
        parentId: form.parentId || null,
        headId: form.headId || null,
      }),
    });
    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      setError(data.error ?? 'Something went wrong');
      return;
    }

    setForm({ name: '', parentId: '', headId: '' });
    setShowForm(false);
    load();
  }

  async function toggleStatus(dept: Department) {
    const nextStatus = dept.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    await fetch(`/api/departments/${dept.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    load();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Cancel' : 'New Department'}
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardContent>
            <form onSubmit={handleCreate} className="grid grid-cols-3 gap-4 items-end">
              <div>
                <Label htmlFor="dept-name">Name</Label>
                <Input
                  id="dept-name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Engineering"
                />
              </div>
              <div>
                <Label htmlFor="dept-parent">Parent Department (optional)</Label>
                <Select
                  id="dept-parent"
                  value={form.parentId}
                  onChange={(e) => setForm({ ...form, parentId: e.target.value })}
                >
                  <option value="">None</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="dept-head">Department Head (optional)</Label>
                <Select
                  id="dept-head"
                  value={form.headId}
                  onChange={(e) => setForm({ ...form, headId: e.target.value })}
                >
                  <option value="">Unassigned</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>{e.name}</option>
                  ))}
                </Select>
              </div>
              <div className="col-span-3">
                {error && <p className="text-xs text-status-lost mb-2">{error}</p>}
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? 'Creating…' : 'Create Department'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-ink-muted">
              <th className="p-3 font-medium">Name</th>
              <th className="p-3 font-medium">Parent</th>
              <th className="p-3 font-medium">Head</th>
              <th className="p-3 font-medium">Employees</th>
              <th className="p-3 font-medium">Assets</th>
              <th className="p-3 font-medium">Status</th>
              <th className="p-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={7} className="p-4 text-center text-ink-muted">Loading…</td></tr>
            )}
            {!loading && departments.length === 0 && (
              <tr><td colSpan={7} className="p-4 text-center text-ink-muted">No departments yet.</td></tr>
            )}
            {departments.map((d) => (
              <tr key={d.id} className="border-b border-border last:border-0">
                <td className="p-3 font-medium text-ink">{d.name}</td>
                <td className="p-3 text-ink-muted">{d.parent?.name ?? '—'}</td>
                <td className="p-3 text-ink-muted">{d.head?.name ?? '—'}</td>
                <td className="p-3 text-ink-muted">{d._count.employees}</td>
                <td className="p-3 text-ink-muted">{d._count.assets}</td>
                <td className="p-3">
                  <span className={d.status === 'ACTIVE' ? 'text-status-available' : 'text-ink-faint'}>
                    {d.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <Button variant="ghost" size="sm" onClick={() => toggleStatus(d)}>
                    {d.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
