import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { EXIT_WORK_ITEM_KINDS } from '../common/capabilities/principal-capabilities.capabilities';
import { refuse } from './principal-capabilities.helper';

/**
 * Exit checklist reads (FEATURE-30 FR-013, FR-017). Every read carries the
 * tenant AND the school explicitly: backend Prisma bypasses RLS. A fence
 * outside the caller's school answers the same not-found as a missing one.
 */

export interface ExitReadScope {
  tenantId: string;
  organizationId: string;
}

export interface ExitWorkItemView {
  kind: string;
  state: string;
  detail: string | null;
  updated_at: Date;
}

export interface ExitFenceView {
  id: string;
  organization_id: string;
  principal_id: string;
  effective_at: Date;
  status: string;
  created_at: Date;
  updated_at: Date;
  items: ExitWorkItemView[];
}

type ExitReadClient = Pick<
  Prisma.TransactionClient,
  'access_exit_fences' | 'access_exit_work_items'
>;

const EXIT_LIST_MAX = 100;
const EXIT_LIST_DEFAULT = 25;

const FENCE_SELECT = {
  id: true,
  organization_id: true,
  principal_id: true,
  effective_at: true,
  status: true,
  created_at: true,
  updated_at: true,
} as const;

/** Orders items in checklist order so every item is reported, each with its own state. */
function orderItems(
  items: Array<ExitWorkItemView & { fence_id?: string }>,
): ExitWorkItemView[] {
  const rank = (kind: string) => {
    const i = (EXIT_WORK_ITEM_KINDS as readonly string[]).indexOf(kind);
    return i === -1 ? EXIT_WORK_ITEM_KINDS.length : i;
  };
  return [...items]
    .sort((a, b) => rank(a.kind) - rank(b.kind))
    .map(({ kind, state, detail, updated_at }) => ({
      kind,
      state,
      detail: detail ?? null,
      updated_at,
    }));
}

async function itemsFor(
  client: ExitReadClient,
  scope: ExitReadScope,
  fenceIds: string[],
): Promise<Map<string, ExitWorkItemView[]>> {
  const byFence = new Map<string, ExitWorkItemView[]>();
  if (fenceIds.length === 0) return byFence;
  const rows = await client.access_exit_work_items.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      fence_id: { in: fenceIds },
    },
    select: {
      fence_id: true,
      kind: true,
      state: true,
      detail: true,
      updated_at: true,
    },
    take: fenceIds.length * EXIT_WORK_ITEM_KINDS.length,
  });
  for (const row of rows) {
    const list = byFence.get(row.fence_id) ?? [];
    list.push(row);
    byFence.set(row.fence_id, list);
  }
  for (const [id, list] of byFence) byFence.set(id, orderItems(list));
  return byFence;
}

/** One fence with every work item; a fence outside this tenant and school is not found. */
export async function readExitFence(
  client: ExitReadClient,
  scope: ExitReadScope,
  fenceId: string,
): Promise<ExitFenceView> {
  const fence = await client.access_exit_fences.findFirst({
    where: {
      id: fenceId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: FENCE_SELECT,
  });
  if (!fence) refuse(ErrorCode.ACCESS_EXIT_NOT_FOUND, 'Not found');
  const items = await itemsFor(client, scope, [fence.id]);
  return { ...fence, items: items.get(fence.id) ?? [] };
}

/** One keyset page of fences at one school (id order), default 25 and at most 100. */
export async function listExitFences(
  client: ExitReadClient,
  scope: ExitReadScope,
  query: { principal_id?: string; cursor?: string; limit?: number },
): Promise<{ items: ExitFenceView[]; next_cursor: string | null }> {
  const take = Math.min(
    Math.max(query.limit ?? EXIT_LIST_DEFAULT, 1),
    EXIT_LIST_MAX,
  );
  const fences = await client.access_exit_fences.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      ...(query.principal_id ? { principal_id: query.principal_id } : {}),
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    select: FENCE_SELECT,
    orderBy: { id: 'asc' },
    take,
  });
  const items = await itemsFor(
    client,
    scope,
    fences.map((f) => f.id),
  );
  return {
    items: fences.map((f) => ({ ...f, items: items.get(f.id) ?? [] })),
    next_cursor: fences.length === take ? fences[fences.length - 1].id : null,
  };
}

/** The job report: per-fence, per-item states and nothing that names a person. */
export interface ExitFenceRunReport {
  ran: number;
  fences: Array<{
    fence_id: string;
    due: boolean;
    items: Record<string, string>;
    failed?: boolean;
  }>;
}
