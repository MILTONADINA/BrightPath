import type { Prisma } from '@prisma/client';
import {
  ERASURE_COPY_KINDS,
  type ErasureCopyKind,
  type ErasureItemState,
} from '../common/graph-locale-policy-policy-helper';
import type {
  LocalePolicyErasureWorkItemDto,
  LocalePolicyRightsCaseDto,
} from './dto/locale-policy-rights.dto';
import { localePolicyNotFound } from './locale-policy-request';

type Tx = Prisma.TransactionClient;

/**
 * FR-011: immutable money, academic, audit and provider history is never
 * deleted or overwritten by erasure. Each such record class is an inventory
 * item that is lawfully excepted under the jurisdiction's retention policy and
 * gets an appended, linked restriction fact instead of a destructive change.
 */
export const IMMUTABLE_HISTORY_REFS = [
  'primary:finance_history',
  'primary:academic_history',
  'primary:audit_history',
] as const;

/**
 * The inventory of an erasure plan: one work item per copy kind of the
 * subject's mutable data, plus one per immutable history class. "Delete all" is
 * never a single item (FR-011).
 */
export function erasureInventory(): Array<{
  copy_kind: ErasureCopyKind;
  copy_ref: string;
  immutable: boolean;
}> {
  const mutable = ERASURE_COPY_KINDS.map((kind) => ({
    copy_kind: kind,
    copy_ref: `${kind}:subject_records`,
    immutable: false,
  }));
  const immutable = IMMUTABLE_HISTORY_REFS.map((ref) => ({
    copy_kind: 'primary' as const,
    copy_ref: ref,
    immutable: true,
  }));
  return [...mutable, ...immutable];
}

export const isImmutableRef = (ref: string): boolean =>
  (IMMUTABLE_HISTORY_REFS as readonly string[]).includes(ref);

export const CASE_ITEM_LIMIT = 100;

type CaseRow = Prisma.privacy_rights_casesGetPayload<{
  include: {
    privacy_erasure_work_items: true;
    _count: { select: { privacy_rights_case_requests: true } };
  };
}>;

/** Case under tenant AND school predicates, or the uniform not-found. */
export async function loadCase(
  db: Pick<Tx, 'privacy_rights_cases'>,
  tenantId: string,
  organizationId: string,
  id: string,
): Promise<CaseRow> {
  const row = await db.privacy_rights_cases.findFirst({
    where: { id, tenant_id: tenantId, organization_id: organizationId },
    include: {
      privacy_erasure_work_items: {
        orderBy: { id: 'asc' },
        take: CASE_ITEM_LIMIT,
      },
      _count: { select: { privacy_rights_case_requests: true } },
    },
  });
  if (!row) throw localePolicyNotFound();
  return row;
}

export function toItemDto(
  i: CaseRow['privacy_erasure_work_items'][number],
): LocalePolicyErasureWorkItemDto {
  return {
    id: i.id,
    copy_kind: i.copy_kind,
    copy_ref: i.copy_ref,
    state: i.state as ErasureItemState,
    exception_ground: i.exception_ground,
    failure_class: i.failure_class,
    attempts: i.attempts,
  };
}

export function toCaseDto(row: CaseRow): LocalePolicyRightsCaseDto {
  return {
    id: row.id,
    organization_id: row.organization_id,
    right_kind: row.right_kind,
    state: row.state,
    clock_origin: row.clock_origin.toISOString(),
    deadline_policy_ref: row.deadline_policy_ref,
    matrix_version: row.matrix_version,
    request_count: row._count.privacy_rights_case_requests,
    work_items: row.privacy_erasure_work_items.map(toItemDto),
  };
}

/** Active legal hold on the subject (applied and not released, not expired). */
export async function activeHold(
  tx: Pick<Tx, 'privacy_legal_holds'>,
  scope: { tenantId: string; organizationId: string },
  subjectRef: string,
  now: Date,
): Promise<{ id: string; ground: string } | null> {
  const hold = await tx.privacy_legal_holds.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      subject_ref: subjectRef,
      released_at: null,
      OR: [{ expires_at: null }, { expires_at: { gt: now } }],
    },
    orderBy: { created_at: 'asc' },
    select: { id: true, ground: true },
  });
  return hold ?? null;
}

type ItemRow = CaseRow['privacy_erasure_work_items'][number];

/**
 * Executes one work item (FR-014). A hold is checked before every destructive
 * step: a held item is never executed and becomes lawfully excepted citing the
 * hold's ground. The transition is a compare-and-set on the state and attempt
 * count, so a concurrent retry cannot apply the same item twice.
 */
export async function executeItem(
  tx: Pick<
    Tx,
    'privacy_erasure_work_items' | 'privacy_legal_holds' | 'audit_logs'
  >,
  scope: { tenantId: string; organizationId: string; actorId: string },
  item: ItemRow,
  subjectRef: string,
  run: (
    item: ItemRow,
  ) => Promise<
    { outcome: 'completed' } | { outcome: 'failed'; failure_class: string }
  >,
  audit: (
    event:
      | 'privacy.erasure.item.completed'
      | 'privacy.erasure.item.failed'
      | 'privacy.erasure.item.excepted',
    itemId: string,
  ) => Promise<void>,
): Promise<void> {
  const hold = await activeHold(tx, scope, subjectRef, new Date());
  const result = hold
    ? {
        state: 'lawfully_excepted',
        hold_id: hold.id,
        exception_ground: `legal_hold:${hold.ground}`,
        failure_class: null,
      }
    : await run(item).then((r) =>
        r.outcome === 'completed'
          ? {
              state: 'completed',
              hold_id: null,
              exception_ground: null,
              failure_class: null,
            }
          : {
              state: 'failed',
              hold_id: null,
              exception_ground: null,
              failure_class: r.failure_class,
            },
      );
  const updated = await tx.privacy_erasure_work_items.updateMany({
    where: {
      id: item.id,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      state: item.state,
      attempts: item.attempts,
    },
    data: { ...result, attempts: item.attempts + 1 },
  });
  if (updated.count !== 1) return;
  await audit(
    result.state === 'completed'
      ? 'privacy.erasure.item.completed'
      : result.state === 'failed'
        ? 'privacy.erasure.item.failed'
        : 'privacy.erasure.item.excepted',
    item.id,
  );
}
