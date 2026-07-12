'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';

interface Employee {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'ASSET_MANAGER' | 'DEPARTMENT_HEAD' | 'EMPLOYEE';
  status: 'ACTIVE' | 'INACTIVE';
  department: { id: string; name: string } | null;
}

interface Department {
  id: string;
  name: string;
}

const ROLE_OPTIONS = [
  { value: 'EMPLOYEE', label: 'Employee' },
  { value: 'DEPARTMENT_HEAD', label: 'Department Head' },
  { value: 'ASSET_MANAGER', label: 'Asset Manager' },
  { value: 'ADMIN', label: 'Admin' },
];

export function EmployeesTab() {
  const { data: session } = useSession();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<{ id: string; message: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [empRes, deptRes] = await Promise.all([fetch('/api/employees'), fetch('/api/departments')]);
    const empData = await empRes.json();
    const deptData = await deptRes.json();
    setEmployees(empData.employees ?? []);
    setDepartments(deptData.departments ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function updateEmployee(id: string, patch: Partial<Pick<Employee, 'role' | 'status'>> & { departmentId?: string | null }) {
    setSavingId(id);
    setErrorId(null);

    const res = await fetch(`/api/employees/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    setSavingId(null);

    if (!res.ok) {
      setErrorId({ id, message: data.error ?? 'Something went wrong' });
      return;
    }

    load();
  }

  return (
    <Card>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs text-ink-muted">
            <th className="p-3 font-medium">Name</th>
            <th className="p-3 font-medium">Email</th>
            <th className="p-3 font-medium">Department</th>
            <th className="p-3 font-medium">Role</th>
            <th className="p-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr><td colSpan={5} className="p-4 text-center text-ink-muted">Loading…</td></tr>
          )}
          {!loading && employees.length === 0 && (
            <tr><td colSpan={5} className="p-4 text-center text-ink-muted">No employees yet.</td></tr>
          )}
          {employees.map((emp) => {
            const isSelf = emp.id === session?.user.id;
            return (
              <tr key={emp.id} className="border-b border-border last:border-0 align-top">
                <td className="p-3 font-medium text-ink whitespace-nowrap">
                  {emp.name} {isSelf && <span className="text-ink-faint text-xs">(you)</span>}
                </td>
                <td className="p-3 text-ink-muted">{emp.email}</td>
                <td className="p-3">
                  <Select
                    value={emp.department?.id ?? ''}
                    disabled={savingId === emp.id}
                    onChange={(e) => updateEmployee(emp.id, { departmentId: e.target.value || null })}
                    className="h-8 text-xs"
                  >
                    <option value="">No department</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </Select>
                </td>
                <td className="p-3">
                  <Select
                    value={emp.role}
                    disabled={savingId === emp.id || isSelf}
                    onChange={(e) => updateEmployee(emp.id, { role: e.target.value as Employee['role'] })}
                    className="h-8 text-xs"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </Select>
                  {errorId?.id === emp.id && (
                    <p className="text-[11px] text-status-lost mt-1">{errorId.message}</p>
                  )}
                </td>
                <td className="p-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={savingId === emp.id || isSelf}
                    onClick={() => updateEmployee(emp.id, { status: emp.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}
                  >
                    {emp.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
