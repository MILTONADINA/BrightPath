import type { Prisma } from '@prisma/client';
import { readCompleteSet } from '../common/complete-read.helper';
import {
  caseMayComplete,
  checkDistinctActors,
  itemNeedsExecution,
  type ErasureCopyKind,
  type ErasureItemState,
} from '../common/graph-locale-policy-policy-helper';
import { resolveJurisdiction } from '../settings/locale-policy.helper';
import type { LocalePolicyRightsCaseDto } from './dto/locale-policy-rights.dto';
import {
  writeLocalePolicyAudit,
  type LocalePolicyAuditEvent,
} from './locale-policy-audit.helper';
import type { LocalePolicyErasureExecutorService } from './locale-policy-erasure-executor.service';
import {
  erasureInventory,
  executeItem,
  loadCase,
  toCaseDto,
} from './locale-policy-erasure.helper';
import {
  LocalePolicyRefusalException,
  throwIfRefused,
} from './locale-policy-request';

type Tx = Prisma.TransactionClient;

export interface ErasureScope {
  tenantId: string;
  organizationId: string;
  actorId: string;
}

function audit(
  tx: Tx,
  scope: ErasureScope,
  event: LocalePolicyAuditEvent,
  resourceId: string,
): Promise<void> {
  return writeLocalePolicyAudit(tx, {
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    actorId: scope.actorId,
    event,
    resourceType: 'privacy_rights_case',
    resourceId,
    changes: {},
  });
}

async function setCaseState(
  tx: Tx,
  scope: ErasureScope,
  caseId: string,
  state: string,
) {
  await tx.privacy_rights_cases.updateMany({
    where: {
      id: caseId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    data: { state },
  });
}

/**
 * Effect of PRIVACY_ERASURE_PLAN_APPROVE (FR-011, FR-014). Only an open,
 * verified erasure case with an approved jurisdiction can be planned. Mutable
 * copies become pending items; immutable history becomes a lawfully excepted
 * item citing the retention policy, with an appended restriction fact.
 */
export async function approvePlanEffect(
  tx: Tx,
  scope: ErasureScope,
  caseId: string,
): Promise<LocalePolicyRightsCaseDto> {
  const found = await loadCase(
    tx,
    scope.tenantId,
    scope.organizationId,
    caseId,
  );
  if (found.right_kind !== 'erasure' || found.state !== 'open') {
    throw new LocalePolicyRefusalException('CASE_NOT_READY');
  }
  const profile = await resolveJurisdiction(tx, scope.tenantId);
  if (!profile)
    throw new LocalePolicyRefusalException('JURISDICTION_NOT_CONFIGURED');
  const owned = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    case_id: caseId,
  };
  const plan = await tx.privacy_erasure_plans.create({
    data: { ...owned, approved_by: scope.actorId },
  });
  for (const entry of erasureInventory()) {
    const item = await tx.privacy_erasure_work_items.create({
      data: {
        ...owned,
        plan_id: plan.id,
        copy_kind: entry.copy_kind,
        copy_ref: entry.copy_ref,
        state: entry.immutable ? 'lawfully_excepted' : 'pending',
        exception_ground: entry.immutable
          ? `retention:${profile.retention_policy_ref}`
          : null,
      },
    });
    if (!entry.immutable) continue;
    await tx.privacy_correction_facts.create({
      data: {
        ...owned,
        work_item_id: item.id,
        fact_kind: 'erasure_restriction',
        record_class: entry.copy_ref,
        created_by: scope.actorId,
      },
    });
    await audit(tx, scope, 'privacy.erasure.item.excepted', item.id);
  }
  await setCaseState(tx, scope, caseId, 'erasure_planned');
  await audit(tx, scope, 'privacy.erasure.planned', plan.id);
  return toCaseDto(
    await loadCase(tx, scope.tenantId, scope.organizationId, caseId),
  );
}

/**
 * Effect of PRIVACY_ERASURE_PLAN_EXECUTE (FR-014). A distinct actor runs every
 * pending or failed item; completed and excepted items are never repeated. The
 * case completes only when every item is terminal (SC-004).
 */
export async function executePlanEffect(
  tx: Tx,
  scope: ErasureScope,
  caseId: string,
  executor: LocalePolicyErasureExecutorService,
): Promise<LocalePolicyRightsCaseDto> {
  const found = await loadCase(
    tx,
    scope.tenantId,
    scope.organizationId,
    caseId,
  );
  const where = {
    case_id: caseId,
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const plan = await tx.privacy_erasure_plans.findFirst({ where });
  if (!plan || !found.subject_ref) {
    throw new LocalePolicyRefusalException('ERASURE_PLAN_NOT_APPROVED');
  }
  throwIfRefused(checkDistinctActors(plan.approved_by, scope.actorId));
  const subjectRef = found.subject_ref;
  for (const item of found.privacy_erasure_work_items) {
    if (!itemNeedsExecution(item.state as ErasureItemState)) continue;
    await executeItem(
      tx,
      scope,
      item,
      subjectRef,
      (i) =>
        executor.execute({
          tenantId: scope.tenantId,
          organizationId: scope.organizationId,
          copyKind: i.copy_kind as ErasureCopyKind,
          copyRef: i.copy_ref,
          subjectRef,
        }),
      (event, itemId) => audit(tx, scope, event, itemId),
    );
  }
  // Case completion needs EVERY item terminal: a partial read could report a
  // case complete while unread items are still pending, so walk the whole set.
  const items = await readCompleteSet(
    'erasure work items of the case',
    (take, cursorId) =>
      tx.privacy_erasure_work_items.findMany({
        where,
        select: { id: true, state: true, exception_ground: true },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    { pageSize: 500, ceiling: 20000 },
  );
  const complete = caseMayComplete(
    items.map((i) => ({
      state: i.state as ErasureItemState,
      exception_ground: i.exception_ground,
    })),
  );
  await setCaseState(
    tx,
    scope,
    caseId,
    complete ? 'completed' : 'erasure_in_progress',
  );
  if (complete)
    await audit(tx, scope, 'privacy.erasure.case.completed', caseId);
  return toCaseDto(
    await loadCase(tx, scope.tenantId, scope.organizationId, caseId),
  );
}
