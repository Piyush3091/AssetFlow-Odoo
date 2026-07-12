import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { AssetFilters } from './_components/asset-filters';

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: { q?: string; category?: string; status?: string; department?: string; location?: string };
}) {
  const session = await getServerSession(authOptions);
  const canRegister = session?.user.role === 'ADMIN' || session?.user.role === 'ASSET_MANAGER';

  const where: Prisma.AssetWhereInput = {};
  const q = searchParams.q?.trim();
  if (q) {
    where.OR = [
      { assetTag: { contains: q, mode: 'insensitive' } },
      { serialNumber: { contains: q, mode: 'insensitive' } },
      { name: { contains: q, mode: 'insensitive' } },
    ];
  }
  if (searchParams.category) where.categoryId = searchParams.category;
  if (searchParams.status) where.status = searchParams.status as Prisma.AssetWhereInput['status'];
  if (searchParams.department) where.departmentId = searchParams.department;
  if (searchParams.location?.trim()) {
    where.location = { contains: searchParams.location.trim(), mode: 'insensitive' };
  }

  const [assets, categories, departments] = await Promise.all([
    prisma.asset.findMany({
      where,
      include: {
        category: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.assetCategory.findMany({ orderBy: { name: 'asc' } }),
    prisma.department.findMany({ where: { status: 'ACTIVE' }, orderBy: { name: 'asc' } }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold text-ink">Asset Directory</h1>
          <p className="text-sm text-ink-muted">{assets.length} asset{assets.length === 1 ? '' : 's'} on record.</p>
        </div>
        {canRegister && (
          <Link href="/assets/new">
            <Button size="sm">Register Asset</Button>
          </Link>
        )}
      </div>

      <Card>
        <CardContent>
          <AssetFilters categories={categories} departments={departments} initial={searchParams} />
        </CardContent>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-medium text-ink-muted">
                <th className="px-5 py-3">Asset Tag</th>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Location</th>
              </tr>
            </thead>
            <tbody>
              {assets.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-sm text-ink-muted">
                    No assets match these filters.
                  </td>
                </tr>
              )}
              {assets.map((asset) => (
                <tr key={asset.id} className="border-b border-border last:border-0 hover:bg-paper">
                  <td className="px-5 py-3">
                    <Link href={`/assets/${asset.id}`} className="asset-tag">
                      {asset.assetTag}
                    </Link>
                  </td>
                  <td className="px-5 py-3">
                    <Link href={`/assets/${asset.id}`} className="font-medium text-ink hover:text-brand">
                      {asset.name}
                    </Link>
                    {asset.isBookable && (
                      <span className="ml-2 text-[10px] uppercase tracking-wide text-brand">Bookable</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-ink-muted">{asset.category.name}</td>
                  <td className="px-5 py-3"><StatusBadge status={asset.status} /></td>
                  <td className="px-5 py-3 text-ink-muted">{asset.department?.name ?? '—'}</td>
                  <td className="px-5 py-3 text-ink-muted">{asset.location ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
