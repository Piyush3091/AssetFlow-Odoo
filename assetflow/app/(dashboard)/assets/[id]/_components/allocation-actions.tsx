'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';

interface Employee {
  id: string;
  name: string;
  department: { id: string; name: string } | null;
}
interface Department {
  id: string;
  name: string;
}

interface ActiveAllocation {
  id: string;
  employee: { id: string; name: string } | null;
  department: { id: string; name: string } | null;
  expectedReturnDate: string | null;
}

export function AllocationActions({
  assetId,
  assetStatus,
  activeAllocation,
  canManage,
}: {
  assetId: string;
  assetStatus: string;
  activeAllocation: ActiveAllocation | null;
  canManage: boolean; // ADMIN / ASSET_MANAGER
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [showAllocate, setShowAllocate] = useState(false);
  const [showReturn, setShowReturn] = useState(false);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [target, setTarget] = useState<{ type: 'employee' | 'department'; id: string }>({
    type: 'employee',
    id: '',
  });
  const [expectedReturnDate, setExpectedReturnDate] = useState('');
  const [conditionNote, setConditionNote] = useState('');

  useEffect(() => {
    if (!showAllocate) return;
    Promise.all([fetch('/api/employees'), fetch('/api/departments')])
      .then(async ([e, d]) => [await e.json(), await d.json()])
      .then(([e, d]) => {
        setEmployees(e.employees ?? []);
        setDepartments((d.departments ?? []).filter((x: { status: string }) => x.status === 'ACTIVE'));
      });
  }, [showAllocate]);

  const isCurrentHolder = activeAllocation?.employee?.id === session?.user?.id;

  async function handleAllocate(e: React.FormEvent) {
    e.preventDefault();
    if (!target.id) {
      setError('Choose an employee or department');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch('/api/allocations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assetId,
        employeeId: target.type === 'employee' ? target.id : undefined,
        departmentId: target.type === 'department' ? target.id : undefined,
        expectedReturnDate: expectedReturnDate || undefined,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? 'Could not allocate this asset');
      return;
    }
    setShowAllocate(false);
    router.refresh();
  }

  async function handleReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAllocation) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/allocations/${activeAllocation.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'return', conditionNote }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? 'Could not process the return');
      return;
    }
    setShowReturn(false);
    router.refresh();
  }

  async function handleRequestTransfer() {
    setBusy(true);
    setError(null);
    const res = await fetch('/api/transfers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assetId, toEmployeeId: session?.user?.id }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? 'Could not request a transfer');
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 justify-end">
        {assetStatus === 'AVAILABLE' && canManage && !showAllocate && (
          <Button size="sm" onClick={() => setShowAllocate(true)}>
            Allocate
          </Button>
        )}
        {assetStatus === 'ALLOCATED' && activeAllocation && (
          <>
            {canManage && !showReturn && (
              <Button size="sm" variant="secondary" onClick={() => setShowReturn(true)}>
                Return Asset
              </Button>
            )}
            {!isCurrentHolder && (
              <Button size="sm" variant="secondary" onClick={handleRequestTransfer} disabled={busy}>
                Request Transfer to Me
              </Button>
            )}
          </>
        )}
      </div>

      {error && <p className="text-xs text-status-lost text-right">{error}</p>}

      {showAllocate && (
        <form onSubmit={handleAllocate} className="rounded-md border border-border bg-paper p-4 space-y-3">
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={target.type === 'employee' ? 'primary' : 'secondary'}
              onClick={() => setTarget({ type: 'employee', id: '' })}
            >
              To Employee
            </Button>
            <Button
              type="button"
              size="sm"
              variant={target.type === 'department' ? 'primary' : 'secondary'}
              onClick={() => setTarget({ type: 'department', id: '' })}
            >
              To Department
            </Button>
          </div>
          {target.type === 'employee' ? (
            <div>
              <Label>Employee</Label>
              <Select value={target.id} onChange={(e) => setTarget({ type: 'employee', id: e.target.value })}>
                <option value="">Select employee…</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} {emp.department ? `— ${emp.department.name}` : ''}
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <div>
              <Label>Department</Label>
              <Select value={target.id} onChange={(e) => setTarget({ type: 'department', id: e.target.value })}>
                <option value="">Select department…</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div>
            <Label>Expected Return Date (optional)</Label>
            <Input type="date" value={expectedReturnDate} onChange={(e) => setExpectedReturnDate(e.target.value)} />
          </div>
          <div className="flex gap-2 justify-end">
            <Button type="button" size="sm" variant="ghost" onClick={() => setShowAllocate(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? 'Allocating…' : 'Confirm Allocation'}
            </Button>
          </div>
        </form>
      )}

      {showReturn && (
        <form onSubmit={handleReturn} className="rounded-md border border-border bg-paper p-4 space-y-3">
          <div>
            <Label>Condition Check-in Note (optional)</Label>
            <Input
              value={conditionNote}
              onChange={(e) => setConditionNote(e.target.value)}
              placeholder="e.g. Minor scratch on the lid"
            />
          </div>
          <div className="flex gap-2 justify-end">
            <Button type="button" size="sm" variant="ghost" onClick={() => setShowReturn(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? 'Processing…' : 'Confirm Return'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
