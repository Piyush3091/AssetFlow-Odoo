'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

export function TransferActions({ transferId }: { transferId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function resolve(approve: boolean) {
    setBusy(approve ? 'approve' : 'reject');
    setError(null);
    const res = await fetch(`/api/transfers/${transferId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approve }),
    });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) {
      setError(data.error ?? 'Could not resolve this request');
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2 justify-end">
      {error && <span className="text-xs text-status-lost">{error}</span>}
      <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => resolve(false)}>
        {busy === 'reject' ? 'Rejecting…' : 'Reject'}
      </Button>
      <Button size="sm" disabled={!!busy} onClick={() => resolve(true)}>
        {busy === 'approve' ? 'Approving…' : 'Approve'}
      </Button>
    </div>
  );
}
