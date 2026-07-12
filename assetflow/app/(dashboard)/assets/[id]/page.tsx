import Link from 'next/link';
import { notFound } from 'next/navigation';
import { format } from 'date-fns';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { AssetEditPanel } from './_components/asset-edit-panel';
import { AllocationActions } from './_components/allocation-actions';

export default async function AssetDetailPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);

  const [asset, categories, departments] = await Promise.all([
    prisma.asset.findUnique({
      where: { id: params.id },
      include: {
        category: true,
        department: true,
        registeredBy: { select: { id: true, name: true, email: true } },
        allocations: {
          orderBy: { allocatedAt: 'desc' },
          include: {
            employee: { select: { id: true, name: true } },
            department: { select: { id: true, name: true } },
          },
        },
        maintenanceRequests: { orderBy: { createdAt: 'desc' } },
      },
    }),
    prisma.assetCategory.findMany({ orderBy: { name: 'asc' } }),
    prisma.department.findMany({ where: { status: 'ACTIVE' }, orderBy: { name: 'asc' } }),
  ]);

  if (!asset) notFound();

  const canEdit = session?.user.role === 'ADMIN' || session?.user.role === 'ASSET_MANAGER';
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(asset.assetTag)}`;

  const activeAllocationRecord = asset.allocations.find((a) => a.status === 'ACTIVE' || a.status === 'OVERDUE');
  const activeAllocation = activeAllocationRecord
    ? {
        id: activeAllocationRecord.id,
        employee: activeAllocationRecord.employee,
        department: activeAllocationRecord.department,
        expectedReturnDate: activeAllocationRecord.expectedReturnDate
          ? activeAllocationRecord.expectedReturnDate.toISOString()
          : null,
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/assets" className="text-xs text-ink-muted hover:text-brand">← Back to Directory</Link>
          <div className="flex items-center gap-3 mt-1">
            <h1 className="font-display text-xl font-semibold text-ink">{asset.name}</h1>
            <span className="asset-tag">{asset.assetTag}</span>
          </div>
          <div className="mt-1"><StatusBadge status={asset.status} /></div>
        </div>
        {canEdit && (
          <AssetEditPanel
            assetId={asset.id}
            initial={{
              condition: asset.condition,
              location: asset.location,
              isBookable: asset.isBookable,
              departmentId: asset.departmentId,
              categoryId: asset.categoryId,
            }}
            categories={categories}
            departments={departments}
          />
        )}
      </div>

      <AllocationActions
        assetId={asset.id}
        assetStatus={asset.status}
        activeAllocation={activeAllocation}
        canManage={canEdit}
      />

      <div className="grid grid-cols-3 gap-6">
        <Card className="col-span-2">
          <CardHeader><h2 className="font-medium text-ink">Details</h2></CardHeader>
          <CardContent className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
            <Field label="Category" value={asset.category.name} />
            <Field label="Condition" value={asset.condition} />
            <Field label="Serial Number" value={asset.serialNumber ?? '—'} />
            <Field label="Location" value={asset.location ?? '—'} />
            <Field label="Department" value={asset.department?.name ?? 'Unassigned'} />
            <Field label="Bookable Resource" value={asset.isBookable ? 'Yes' : 'No'} />
            <Field
              label="Acquisition Date"
              value={asset.acquisitionDate ? format(asset.acquisitionDate, 'MMM d, yyyy') : '—'}
            />
            <Field
              label="Acquisition Cost"
              value={asset.acquisitionCost ? `₹${asset.acquisitionCost.toString()}` : '—'}
            />
            <Field label="Registered By" value={asset.registeredBy.name} />
            <Field label="Registered On" value={format(asset.createdAt, 'MMM d, yyyy')} />
          </CardContent>
          {(asset.photoUrl || asset.documentUrls.length > 0) && (
            <CardContent className="border-t border-border pt-4 space-y-3">
              {asset.photoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={asset.photoUrl} alt={asset.name} className="max-h-40 rounded-md border border-border" />
              )}
              {asset.documentUrls.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-ink-muted mb-1.5">Documents</p>
                  <ul className="space-y-1">
                    {asset.documentUrls.map((url) => (
                      <li key={url}>
                        <a href={url} target="_blank" rel="noreferrer" className="text-xs text-brand hover:underline">
                          {url}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          )}
        </Card>

        <Card>
          <CardHeader><h2 className="font-medium text-ink">QR Code</h2></CardHeader>
          <CardContent className="flex flex-col items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrUrl} alt={`QR code for ${asset.assetTag}`} width={140} height={140} />
            <p className="text-xs text-ink-faint text-center">Scans to the Asset Tag — searchable in the Directory.</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><h2 className="font-medium text-ink">Allocation History</h2></CardHeader>
        <CardContent>
          {asset.allocations.length === 0 ? (
            <p className="text-sm text-ink-muted">No allocation history yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-medium text-ink-muted border-b border-border">
                  <th className="py-2 pr-4">Held By</th>
                  <th className="py-2 pr-4">Allocated</th>
                  <th className="py-2 pr-4">Expected Return</th>
                  <th className="py-2 pr-4">Returned</th>
                  <th className="py-2 pr-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {asset.allocations.map((a) => (
                  <tr key={a.id} className="border-b border-border last:border-0">
                    <td className="py-2 pr-4">{a.employee?.name ?? a.department?.name ?? '—'}</td>
                    <td className="py-2 pr-4 text-ink-muted">{format(a.allocatedAt, 'MMM d, yyyy')}</td>
                    <td className="py-2 pr-4 text-ink-muted">
                      {a.expectedReturnDate ? format(a.expectedReturnDate, 'MMM d, yyyy') : '—'}
                    </td>
                    <td className="py-2 pr-4 text-ink-muted">
                      {a.returnedAt ? format(a.returnedAt, 'MMM d, yyyy') : '—'}
                    </td>
                    <td className="py-2 pr-4"><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><h2 className="font-medium text-ink">Maintenance History</h2></CardHeader>
        <CardContent>
          {asset.maintenanceRequests.length === 0 ? (
            <p className="text-sm text-ink-muted">No maintenance requests yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-medium text-ink-muted border-b border-border">
                  <th className="py-2 pr-4">Issue</th>
                  <th className="py-2 pr-4">Priority</th>
                  <th className="py-2 pr-4">Raised</th>
                  <th className="py-2 pr-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {asset.maintenanceRequests.map((m) => (
                  <tr key={m.id} className="border-b border-border last:border-0">
                    <td className="py-2 pr-4">{m.issueDescription}</td>
                    <td className="py-2 pr-4 text-ink-muted">{m.priority}</td>
                    <td className="py-2 pr-4 text-ink-muted">{format(m.createdAt, 'MMM d, yyyy')}</td>
                    <td className="py-2 pr-4"><StatusBadge status={m.status} /></td>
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

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-ink-muted">{label}</p>
      <p className="text-ink font-medium mt-0.5">{value}</p>
    </div>
  );
}
