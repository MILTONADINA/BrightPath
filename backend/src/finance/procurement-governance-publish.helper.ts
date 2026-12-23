import { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { requestDigest } from '../auth/principal-capabilities.helper';
import {
  type ProcurementActor,
  type ProcurementApprovalWrite,
  type ProcurementApproverPort,
  type ProcurementDraft,
  type ProcurementPublishInput,
  type ProcurementVersion,
  PROCUREMENT_APPROVAL_FAMILY,
  approverRequired,
  invalidProcurement,
  procurementConflict,
} from './procurement-governance-contract.helper';
import {
  type ProcurementDb,
  draftPublished,
  findDraft,
  findVersionIntent,
  insertVersion,
  latestVersion,
  lockProcurementSchool,
  orderNumberTaken,
  supplierInForce,
} from './procurement-governance-store.helper';

const logger = new Logger('finance.procurement.denied');

/** Publication is the approval: a different, school-named person. */
export async function publishProcurementDraft(
  tx: Prisma.TransactionClient,
  approvers: ProcurementApproverPort,
  actor: ProcurementActor,
  draftId: string,
  input: ProcurementPublishInput,
): Promise<ProcurementVersion> {
  const reason = input.reason?.trim();
  if (!reason || reason.length > 500) invalidProcurement();
  const { tenantId, userId } = actor;
  const draft = await findDraft(tx, tenantId, actor.scope, draftId);
  const school = draft.organization_id;
  // The check takes the school grant lock, so it runs before the school row
  // lock: a grant writer holds that lock while its key share waits on the row.
  await assertNamedApprover(approvers, draft, userId, { tx, tenantId });
  await lockProcurementSchool(tx, tenantId, school);

  const digest = requestDigest({ ...input, draft_id: draftId });
  const replay = await findVersionIntent(
    tx,
    tenantId,
    school,
    userId,
    input.intent_id,
  );
  if (replay) {
    const { request_digest, ...stored } = replay;
    if (request_digest !== digest) procurementConflict();
    return stored;
  }
  if (await draftPublished(tx, tenantId, school, draft.id))
    procurementConflict();

  const now = new Date();
  const from = input.effective_from ? new Date(input.effective_from) : now;
  if (!Number.isFinite(from.getTime()) || (input.effective_from && from < now))
    invalidProcurement();
  const previous = await latestVersion(
    tx,
    tenantId,
    school,
    draft.kind,
    draft.record_id,
  );
  if ((previous?.id ?? null) !== input.expected_previous_id)
    procurementConflict();
  // A version dated ahead never freezes the record: a later version replaces
  // it. A cancelled order stays cancelled; a cancellation dated ahead may only
  // be replaced by one that takes effect earlier.
  // A cancellation records what it cancels: one drafted before an amendment
  // would write the older content into the append-only history.
  if (
    draft.event_kind === 'WITHDRAW' &&
    previous &&
    requestDigest([draft.content, draft.currency]) !==
      requestDigest([previous.content, previous.currency])
  )
    procurementConflict();
  if (draft.kind === 'PURCHASE_ORDER') {
    if (
      previous?.event_kind === 'WITHDRAW' &&
      !(draft.event_kind === 'WITHDRAW' && from < previous.effective_from)
    )
      procurementConflict();
    if (draft.event_kind === 'PUBLISH')
      await assertOrderPublishable(tx, tenantId, draft, from);
  }

  const version = await insertNumberedVersion(tx, {
    tenantId,
    organizationId: school,
    draftId: draft.id,
    version: (previous?.version ?? 0) + 1,
    supersedesId: previous?.id ?? null,
    effectiveFrom: from,
    userId,
    reason,
    intentId: input.intent_id,
    digest,
  });
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: tenantId,
      school_id: school,
      user_id: userId,
      action: `finance.procurement.${draft.event_kind.toLowerCase()}`,
      status: 'success',
      resource_type: 'finance_procurement_version',
      resource_id: version.id,
    },
  });
  return version;
}

async function assertNamedApprover(
  approvers: ProcurementApproverPort,
  draft: ProcurementDraft,
  userId: string,
  write: ProcurementApprovalWrite,
): Promise<void> {
  const family = PROCUREMENT_APPROVAL_FAMILY[draft.kind];
  const own = draft.created_by === userId;
  const school = draft.organization_id;
  if (!own && (await approvers.isNamedApprover(school, family, userId, write)))
    return;
  const why = own ? 'OWN_DRAFT' : 'NOT_NAMED_APPROVER';
  logger.warn(`denied family=${family} reason=${why}`);
  approverRequired(why, family);
}

async function assertOrderPublishable(
  db: ProcurementDb,
  tenantId: string,
  draft: ProcurementDraft,
  at: Date,
): Promise<void> {
  const supplier = draft.content.supplier_id;
  const number = draft.content.po_number;
  if (typeof supplier !== 'string' || typeof number !== 'string')
    invalidProcurement();
  if (
    !(await supplierInForce(db, tenantId, draft.organization_id, supplier, at))
  )
    procurementConflict('SUPPLIER_NOT_IN_FORCE');
  if (await orderNumberTaken(db, tenantId, number, draft.record_id))
    procurementConflict('ORDER_NUMBER_TAKEN');
}

/**
 * The school lock does not serialise two schools of one tenant, so both may
 * pass the order-number check. The index refuses the second; say so.
 */
async function insertNumberedVersion(
  db: ProcurementDb,
  row: Parameters<typeof insertVersion>[1],
) {
  try {
    return await insertVersion(db, row);
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      error.message.includes('"finance_procurement_order_number_key"')
    )
      procurementConflict('ORDER_NUMBER_TAKEN');
    throw error;
  }
}
