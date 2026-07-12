import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/require-role';
import { returnAsset, LifecycleError } from '@/lib/asset-lifecycle';

const returnSchema = z.object({
  action: z.literal('return'),
  conditionNote: z.string().optional(),
});

// PATCH /api/allocations/[id] — currently only supports the return flow
// (action: 'return'). Asset Manager/Admin capture the condition check-in
// note and the asset reverts to Available.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireRole(['ADMIN', 'ASSET_MANAGER']);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const parsed = returnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  }

  try {
    const allocation = await returnAsset({
      allocationId: params.id,
      conditionNote: parsed.data.conditionNote,
      actorId: auth.user.id,
    });
    return NextResponse.json({ allocation });
  } catch (e) {
    if (e instanceof LifecycleError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }
}
