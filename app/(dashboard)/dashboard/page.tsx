import { prisma } from '@/lib/prisma';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

async function getKpis() {
  const now = new Date();
  const todayEnd = new Date(now);
  todayEnd.setHours(23, 59, 59, 999);

  const [
    assetsAvailable,
    assetsAllocated,
    maintenanceToday,
    activeBookings,
    pendingTransfers,
    upcomingReturns,
    overdueReturns,
  ] = await Promise.all([
    prisma.asset.count({ where: { status: 'AVAILABLE' } }),
    prisma.asset.count({ where: { status: 'ALLOCATED' } }),
    prisma.maintenanceRequest.count({
      where: { status: { in: ['APPROVED', 'TECHNICIAN_ASSIGNED', 'IN_PROGRESS'] } },
    }),
    prisma.booking.count({ where: { status: { in: ['UPCOMING', 'ONGOING'] } } }),
    prisma.transferRequest.count({ where: { status: 'REQUESTED' } }),
    prisma.allocationRecord.count({
      where: { status: 'ACTIVE', expectedReturnDate: { gte: now, lte: todayEnd } },
    }),
    prisma.allocationRecord.count({
      where: { status: { in: ['ACTIVE', 'OVERDUE'] }, expectedReturnDate: { lt: now } },
    }),
  ]);

  return {
    assetsAvailable,
    assetsAllocated,
    maintenanceToday,
    activeBookings,
    pendingTransfers,
    upcomingReturns,
    overdueReturns,
  };
}

export default async function DashboardPage() {
  const kpis = await getKpis();

  const cards = [
    { label: 'Assets Available', value: kpis.assetsAvailable },
    { label: 'Assets Allocated', value: kpis.assetsAllocated },
    { label: 'Maintenance Today', value: kpis.maintenanceToday },
    { label: 'Active Bookings', value: kpis.activeBookings },
    { label: 'Pending Transfers', value: kpis.pendingTransfers },
    { label: 'Upcoming Returns', value: kpis.upcomingReturns },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold text-ink">Dashboard</h1>
          <p className="text-sm text-ink-muted">Operational snapshot, updated in real time.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/assets/new"><Button variant="secondary" size="sm">Register Asset</Button></Link>
          <Link href="/bookings/new"><Button variant="secondary" size="sm">Book Resource</Button></Link>
          <Link href="/maintenance/new"><Button size="sm">Raise Maintenance Request</Button></Link>
        </div>
      </div>

      {kpis.overdueReturns > 0 && (
        <Card className="border-status-lost/30 bg-status-lost/5">
          <CardContent className="flex items-center justify-between py-3.5">
            <p className="text-sm font-medium text-status-lost">
              {kpis.overdueReturns} allocation{kpis.overdueReturns === 1 ? '' : 's'} past the expected return date
            </p>
            <Link href="/allocations?filter=overdue">
              <Button variant="danger" size="sm">Review overdue</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardContent>
              <p className="text-xs font-medium text-ink-muted">{c.label}</p>
              <p className="font-display text-3xl font-semibold text-ink mt-1">{c.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
