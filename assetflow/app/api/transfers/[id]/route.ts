import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/require-role';
import { resolveTransfer, LifecycleError } from '@/lib/asset-lifecycle';

const resolveSchema = z.object({
  approve: z.boolean(),
});

// PATCH /api/transfers/[id] — approve or reject. Matches "Approved (by
// Asset Manager/Department Head)" in the problem statement.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireRole(['ADMIN', 'ASSET_MANAGER', 'DEPARTMENT_HEAD']);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const parsed = resolveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  }

  try {
    const result = await resolveTransfer({
      transferId: params.id,
      approve: parsed.data.approve,
      approverId: auth.user.id,
    });
    return NextResponse.json({ result });
  } catch (e) {
    if (e instanceof LifecycleError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }
}
