import Link from 'next/link';
import { format } from 'date-fns';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { syncOverdueAllocations } from '@/lib/asset-lifecycle';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { ReturnButton } from './_components/return-button';
import { TransferActions } from './_components/transfer-actions';

export default async function AllocationsPage({
  searchParams,
}: {
  searchParams: { filter?: string };
}) {
  await syncOverdueAllocations();

  const session = await getServerSession(authOptions);
  const canReturn = session?.user.role === 'ADMIN' || session?.user.role === 'ASSET_MANAGER';
  const canResolveTransfers =
    session?.user.role === 'ADMIN' || session?.user.role === 'ASSET_MANAGER' || session?.user.role === 'DEPARTMENT_HEAD';

  const overdueOnly = searchParams.filter === 'overdue';

  const [allocations, pendingTransfers] = await Promise.all([
    prisma.allocationRecord.findMany({
      where: { status: overdueOnly ? 'OVERDUE' : { in: ['ACTIVE', 'OVERDUE'] } },
      include: {
        asset: { select: { id: true, assetTag: true, name: true } },
        employee: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
      },
      orderBy: { allocatedAt: 'desc' },
    }),
    prisma.transferRequest.findMany({
      where: { status: 'REQUESTED' },
      include: {
        asset: { select: { id: true, assetTag: true, name: true } },
        fromEmployee: { select: { id: true, name: true } },
        toEmployee: { select: { id: true, name: true } },
      },
      orderBy: { requestedAt: 'desc' },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-semibold text-ink">Allocations & Transfers</h1>
        <p className="text-sm text-ink-muted">
          {overdueOnly ? 'Showing overdue allocations only.' : 'Who holds what, and pending transfer requests.'}
          {overdueOnly && (
            <>
              {' '}
              <Link href="/allocations" className="text-brand hover:underline">
                Clear filter
              </Link>
            </>
          )}
        </p>
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-medium text-ink">Pending Transfer Requests</h2>
        </CardHeader>
        <CardContent>
          {pendingTransfers.length === 0 ? (
            <p className="text-sm text-ink-muted">No pending transfer requests.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-medium text-ink-muted border-b border-border">
                  <th className="py-2 pr-4">Asset</th>
                  <th className="py-2 pr-4">From</th>
                  <th className="py-2 pr-4">To</th>
                  <th className="py-2 pr-4">Requested</th>
                  {canResolveTransfers && <th className="py-2 pr-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody>
                {pendingTransfers.map((t) => (
                  <tr key={t.id} className="border-b border-border last:border-0">
                    <td className="py-2 pr-4">
                      <Link href={`/assets/${t.asset.id}`} className="hover:text-brand">
                        <span className="asset-tag">{t.asset.assetTag}</span> {t.asset.name}
                      </Link>
                    </td>
                    <td className="py-2 pr-4 text-ink-muted">{t.fromEmployee?.name ?? '—'}</td>
                    <td className="py-2 pr-4 text-ink-muted">{t.toEmployee.name}</td>
                    <td className="py-2 pr-4 text-ink-muted">{format(t.requestedAt, 'MMM d, yyyy')}</td>
                    {canResolveTransfers && (
                      <td className="py-2 pr-4">
                        <TransferActions transferId={t.id} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-medium text-ink">{overdueOnly ? 'Overdue Allocations' : 'Active Allocations'}</h2>
        </CardHeader>
        <CardContent>
          {allocations.length === 0 ? (
            <p className="text-sm text-ink-muted">Nothing to show here.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-medium text-ink-muted border-b border-border">
                  <th className="py-2 pr-4">Asset</th>
                  <th className="py-2 pr-4">Held By</th>
                  <th className="py-2 pr-4">Allocated</th>
                  <th className="py-2 pr-4">Expected Return</th>
                  <th className="py-2 pr-4">Status</th>
                  {canReturn && <th className="py-2 pr-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody>
                {allocations.map((a) => (
                  <tr key={a.id} className="border-b border-border last:border-0">
                    <td className="py-2 pr-4">
                      <Link href={`/assets/${a.asset.id}`} className="hover:text-brand">
                        <span className="asset-tag">{a.asset.assetTag}</span> {a.asset.name}
                      </Link>
                    </td>
                    <td className="py-2 pr-4 text-ink-muted">{a.employee?.name ?? a.department?.name ?? '—'}</td>
                    <td className="py-2 pr-4 text-ink-muted">{format(a.allocatedAt, 'MMM d, yyyy')}</td>
                    <td className="py-2 pr-4 text-ink-muted">
                      {a.expectedReturnDate ? format(a.expectedReturnDate, 'MMM d, yyyy') : '—'}
                    </td>
                    <td className="py-2 pr-4">
                      <StatusBadge status={a.status} />
                    </td>
                    {canReturn && <td className="py-2 pr-4 text-right"><ReturnButton allocationId={a.id} /></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
