/**
 * Feature 83 FR-012 / FR-013 / FR-015: the compare-and-set case transition,
 * the versioned case load and the per-store work-item plan, extracted from
 * RightsCaseDecisionService (god-file cap) without behaviour change, except
 * that access/portability plans now honour legal holds (FR-015, see
 * planRightsWorkItems).
 */
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  RightsCaseStatus,
  RightsStore,
  WorkItemState,
  rightsTransitionAllowed,
} from './rights-case-policy.helper';
import { buildErasurePlan } from './rights-fulfilment.helper';
import { withRegisterHolds } from './rights-case-legal-hold.helper';
import {
  PrivacyActor,
  auditPrivacy,
  caseScopeWhere,
  notFound,
  staleVersion,
} from './privacy-rights-scope.helper';
import { PrivacyDecideRightsCaseDto } from './dto/privacy-rights-decision.dto';
import { RIGHTS_CASE_VIEW_SELECT } from './rights-case-view.select';

type Tx = Prisma.TransactionClient;

export function invalidTransition(): DomainException {
  return new DomainException(
    ErrorCode.RIGHTS_CASE_TRANSITION_INVALID,
    'The rights case cannot move to that state from its current state',
  );
}

export interface PlannedRightsWorkItem {
  readonly store: RightsStore;
  readonly state: WorkItemState;
  readonly lawfulExceptionRef: string | null;
}

/**
 * ERASURE always plans the whole store inventory (US-83.11). Every other case
 * type plans the requested stores; FR-015 / US-83.8: a store under a legal
 * hold is planned EXCEPTED with its basis, so the closure receipt reports it
 * copy by copy as a lawful restriction instead of silently omitting it. A
 * held store that was not requested is still listed for the same reason.
 */
export function planRightsWorkItems(
  caseType: string,
  dto: PrivacyDecideRightsCaseDto,
  registerBasis: string | null,
): PlannedRightsWorkItem[] {
  const holds = withRegisterHolds(registerBasis, dto.holds);
  if (caseType === 'ERASURE') return buildErasurePlan(holds);
  const requested = [...new Set(dto.stores ?? [])] as RightsStore[];
  const held = holds.map((h) => h.store).filter((s) => !requested.includes(s));
  return [...requested, ...new Set(held)].map((store) => {
    const hold = holds.find((h) => h.store === store);
    return hold
      ? { store, state: 'EXCEPTED' as const, lawfulExceptionRef: hold.basisRef }
      : { store, state: 'PENDING' as const, lawfulExceptionRef: null };
  });
}

/** The case row a decision path needs, inside the caller scope or 404. */
export async function loadVersionedCase(
  tx: Tx,
  actor: PrivacyActor,
  caseId: string,
  expected: number,
) {
  const row = await tx.rights_cases.findFirst({
    where: { id: caseId, ...caseScopeWhere(actor) },
    select: {
      id: true,
      status: true,
      case_type: true,
      version: true,
      organization_id: true,
      subject_ref: true,
    },
  });
  if (!row) throw notFound();
  if (row.version !== expected) throw staleVersion();
  return row;
}

/**
 * Compare-and-set transition with its audit row in the same transaction.
 * `via` lets an IDENTITY_VERIFIED case pass through DECIDED to FULFILLING in
 * one step when the plan has work items.
 */
export async function transitionRightsCase(
  tx: Tx,
  actor: PrivacyActor,
  current: {
    id: string;
    status: string;
    version: number;
    organization_id: string | null;
  },
  to: RightsCaseStatus,
  data: Prisma.rights_casesUpdateManyMutationInput,
  action: string,
  via?: RightsCaseStatus,
) {
  const from = current.status as RightsCaseStatus;
  const path = via && via !== to ? [via, to] : [to];
  let at = from;
  for (const step of path) {
    if (!rightsTransitionAllowed(at, step)) throw invalidTransition();
    at = step;
  }
  const res = await tx.rights_cases.updateMany({
    where: {
      id: current.id,
      ...caseScopeWhere(actor),
      version: current.version,
    },
    data: {
      ...data,
      status: to,
      version: { increment: 1 },
      updated_at: new Date(),
    },
  });
  if (res.count !== 1) throw staleVersion();
  await auditPrivacy(tx, actor, action, 'rights_case', current.id, {
    from,
    to,
  });
  return tx.rights_cases.findFirstOrThrow({
    where: { id: current.id, ...caseScopeWhere(actor) },
    select: RIGHTS_CASE_VIEW_SELECT,
  });
}

/** Writes the planned work items (create-only; an existing item is kept). */
export async function writePlannedWorkItems(
  tx: Tx,
  actor: PrivacyActor,
  caseId: string,
  items: readonly PlannedRightsWorkItem[],
): Promise<void> {
  for (const item of items) {
    await tx.rights_work_items.upsert({
      where: { case_id_store: { case_id: caseId, store: item.store } },
      create: {
        tenant_id: actor.tenantId,
        case_id: caseId,
        store: item.store,
        state: item.state,
        lawful_exception_ref: item.lawfulExceptionRef,
      },
      update: {},
    });
  }
}
