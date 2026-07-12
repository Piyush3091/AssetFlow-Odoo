import { NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/require-role';
import { formatAssetTag } from '@/lib/utils';

// GET /api/assets — directory list with search + filters.
// Any authenticated role can view (matches sidebar/middleware: /assets has
// no role restriction), registration is restricted in POST below.
export async function GET(req: Request) {
  const auth = await requireRole(['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD', 'EMPLOYEE']);
  if (auth instanceof NextResponse) return auth;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const category = searchParams.get('category');
  const status = searchParams.get('status');
  const department = searchParams.get('department');
  const location = searchParams.get('location')?.trim();

  const where: Prisma.AssetWhereInput = {};

  // Free-text search covers Asset Tag, Serial Number, and Name. A scanned QR
  // code encodes the Asset Tag (see the detail page), so this same field
  // covers "search by QR" too — no separate QR lookup path needed.
  if (q) {
    where.OR = [
      { assetTag: { contains: q, mode: 'insensitive' } },
      { serialNumber: { contains: q, mode: 'insensitive' } },
      { name: { contains: q, mode: 'insensitive' } },
    ];
  }
  if (category) where.categoryId = category;
  if (status) where.status = status as Prisma.AssetWhereInput['status'];
  if (department) where.departmentId = department;
  if (location) where.location = { contains: location, mode: 'insensitive' };

  const assets = await prisma.asset.findMany({
    where,
    include: {
      category: { select: { id: true, name: true } },
      department: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ assets });
}

const createSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  categoryId: z.string().min(1, 'Category is required'),
  serialNumber: z.string().optional(),
  acquisitionDate: z.string().optional(),
  acquisitionCost: z.union([z.number(), z.string()]).optional(),
  condition: z.enum(['NEW', 'GOOD', 'FAIR', 'POOR', 'DAMAGED']).optional(),
  location: z.string().optional(),
  photoUrl: z.union([z.string().url(), z.literal('')]).optional(),
  documentUrls: z.array(z.string()).optional(),
  isBookable: z.boolean().optional(),
  departmentId: z.string().nullable().optional(),
});

// POST /api/assets — register a new asset. Only Asset Manager / Admin can
// register (matches "Asset Manager registers a new asset" in the workflow).
// Enters the system as AVAILABLE — status changes after this always go
// through the future asset-lifecycle service, never a direct field edit.
export async function POST(req: Request) {
  const auth = await requireRole(['ADMIN', 'ASSET_MANAGER']);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  }
  const data = parsed.data;

  const category = await prisma.assetCategory.findUnique({ where: { id: data.categoryId } });
  if (!category) {
    return NextResponse.json({ error: 'Selected category does not exist' }, { status: 400 });
  }

  if (data.departmentId) {
    const department = await prisma.department.findUnique({ where: { id: data.departmentId } });
    if (!department) {
      return NextResponse.json({ error: 'Selected department does not exist' }, { status: 400 });
    }
  }

  // Sequential Asset Tag generation (AF-0001, AF-0002...). Two registrations
  // submitted at the exact same instant could race on the same tag; retry
  // with the next number on a unique-constraint conflict rather than
  // failing outright. (A DB sequence would be the production-grade fix.)
  let asset = null;
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 5 && !asset; attempt++) {
    const count = await prisma.asset.count();
    const assetTag = formatAssetTag(count + 1 + attempt);
    try {
      asset = await prisma.asset.create({
        data: {
          assetTag,
          name: data.name,
          categoryId: data.categoryId,
          serialNumber: data.serialNumber || undefined,
          acquisitionDate: data.acquisitionDate ? new Date(data.acquisitionDate) : undefined,
          acquisitionCost:
            data.acquisitionCost !== undefined && data.acquisitionCost !== ''
              ? new Prisma.Decimal(data.acquisitionCost)
              : undefined,
          condition: data.condition ?? undefined,
          location: data.location || undefined,
          photoUrl: data.photoUrl || undefined,
          documentUrls: data.documentUrls?.filter(Boolean) ?? [],
          isBookable: data.isBookable ?? false,
          departmentId: data.departmentId || undefined,
          registeredById: auth.user.id,
        },
      });
    } catch (e) {
      lastError = e;
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        continue; // asset tag collision — retry with next number
      }
      throw e;
    }
  }

  if (!asset) {
    console.error('Failed to generate a unique asset tag after retries', lastError);
    return NextResponse.json({ error: 'Could not generate a unique asset tag, please retry' }, { status: 500 });
  }

  await prisma.activityLog.create({
    data: {
      actorId: auth.user.id,
      action: 'ASSET_REGISTERED',
      entityType: 'Asset',
      entityId: asset.id,
      details: { assetTag: asset.assetTag, name: asset.name },
    },
  });

  return NextResponse.json({ asset }, { status: 201 });
}
