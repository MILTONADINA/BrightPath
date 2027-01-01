import type { Prisma } from '@prisma/client';
import type {
  LocalePolicyDraftLegalHoldDto,
  LocalePolicyLegalHoldDraftDto,
  LocalePolicyLegalHoldDto,
  LocalePolicyLiftLegalHoldDto,
} from './dto/locale-policy-legal-hold.dto';
import type { NamedApproverPort } from './locale-policy-authority.ports';
import { writeLocalePolicyAudit } from './locale-policy-audit.helper';
import {
  INVITE_APPROVER,
  LifecycleRefusalException,
} from './locale-policy-lifecycle.refusal';
import { isOwnSubject } from './locale-policy-legal-hold-people.helper';
import { localePolicyNotFound } from './locale-policy-request';

type Tx = Prisma.TransactionClient;

export interface HoldScope {
  tenantId: string;
  organizationId: string;
  actorId: string;
}

const FAMILY = 'privacy.legal_hold';

type HoldRow = Prisma.privacy_legal_holdsGetPayload<object>;

const inForce = (row: HoldRow, now: Date): boolean =>
  !row.released_at && (!row.expires_at || row.expires_at > now);

export function holdView(row: HoldRow): LocalePolicyLegalHoldDto {
  return {
    id: row.id,
    organization_id: row.organization_id,
    subject_ref: row.subject_ref,
    ground: row.ground,
    authority: row.authority,
    expires_at: row.expires_at?.toISOString() ?? null,
    released_at: row.released_at?.toISOString() ?? null,
    placed_by: row.created_by,
    created_at: row.created_at.toISOString(),
    in_force: inForce(row, new Date()),
  };
}

export function holdDraftView(
  row: Prisma.privacy_legal_hold_draftsGetPayload<object>,
): LocalePolicyLegalHoldDraftDto {
  return {
    id: row.id,
    organization_id: row.organization_id,
    subject_ref: row.subject_ref,
    ground: row.ground,
    authority: row.authority,
    expires_at: row.expires_at?.toISOString() ?? null,
    supersedes_hold_id: row.supersedes_hold_id ?? null,
    reason: row.reason,
    drafted_by: row.drafted_by,
    created_at: row.created_at.toISOString(),
  };
}

/** What the draft list says about each row: published, and newest (LH-5). */
export async function holdDraftMarks(
  db: Pick<Tx, 'privacy_legal_hold_drafts' | 'privacy_legal_hold_publications'>,
  school: { tenant_id: string; organization_id: string },
  rows: { id: string; subject_ref: string }[],
) {
  const published = await db.privacy_legal_hold_publications.findMany({
    where: { ...school, draft_id: { in: rows.map((row) => row.id) } },
    select: { draft_id: true },
  });
  const heads = await db.privacy_legal_hold_drafts.findMany({
    where: { ...school, subject_ref: { in: rows.map((r) => r.subject_ref) } },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    distinct: ['subject_ref'],
    select: { id: true },
  });
  const done = new Set(published.map((row) => row.draft_id));
  const newest = new Set(heads.map((row) => row.id));
  return (row: { id: string }) => ({
    is_published: done.has(row.id),
    is_newest: newest.has(row.id),
  });
}

function audit(
  tx: Tx,
  scope: HoldScope,
  event: 'privacy.hold.applied' | 'privacy.hold.released',
  holdId: string,
): Promise<void> {
  return writeLocalePolicyAudit(tx, {
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    actorId: scope.actorId,
    event,
    resourceType: 'privacy_legal_hold',
    resourceId: holdId,
    changes: {},
  });
}

const owned = (scope: HoldScope) => ({
  tenant_id: scope.tenantId,
  organization_id: scope.organizationId,
});

export async function requireNamedApprover(
  approvers: NamedApproverPort,
  tx: Tx,
  scope: HoldScope,
): Promise<void> {
  const named = await approvers.isNamedApprover(
    scope.organizationId,
    FAMILY,
    scope.actorId,
    tx,
  );
  if (!named)
    throw new LifecycleRefusalException(
      'LOCALE.APPROVER.NOT_NAMED',
      INVITE_APPROVER,
    );
}

/**
 * Releases a hold in force: the appended lift fact, then the one permitted
 * change of the hold row. A concurrent release loses.
 */
async function releaseHold(
  tx: Tx,
  scope: HoldScope,
  hold: HoldRow,
  fact: { reason: string; evidenceRef: string; replacedBy: string | null },
): Promise<void> {
  await tx.privacy_legal_hold_lifts.create({
    data: {
      ...owned(scope),
      hold_id: hold.id,
      placed_by: hold.created_by,
      lifted_by: scope.actorId,
      reason: fact.reason,
      evidence_ref: fact.evidenceRef,
      replaced_by_hold_id: fact.replacedBy,
    },
  });
  const released = await tx.privacy_legal_holds.updateMany({
    where: { id: hold.id, ...owned(scope), released_at: null },
    data: { released_at: new Date() },
  });
  if (released.count !== 1)
    throw new LifecycleRefusalException('LOCALE.HOLD.NOT_ACTIVE');
  await audit(tx, scope, 'privacy.hold.released', hold.id);
}

export async function insertHoldDraft(
  tx: Tx,
  scope: HoldScope,
  dto: LocalePolicyDraftLegalHoldDto,
): Promise<LocalePolicyLegalHoldDraftDto> {
  if (await isOwnSubject(tx, scope.tenantId, dto.subject_ref, scope.actorId))
    throw new LifecycleRefusalException('LOCALE.HOLD.SELF_SUBJECT');
  if (dto.supersedes_hold_id) {
    const base = await tx.privacy_legal_holds.findFirst({
      where: {
        id: dto.supersedes_hold_id,
        ...owned(scope),
        subject_ref: dto.subject_ref,
      },
      select: { id: true },
    });
    if (!base)
      throw new LifecycleRefusalException('LOCALE.LIFECYCLE.STALE_BASE');
  }
  const row = await tx.privacy_legal_hold_drafts.create({
    data: {
      ...owned(scope),
      subject_ref: dto.subject_ref,
      ground: dto.ground,
      authority: dto.authority,
      expires_at: dto.expires_at ? new Date(dto.expires_at) : null,
      supersedes_hold_id: dto.supersedes_hold_id ?? null,
      reason: dto.reason,
      drafted_by: scope.actorId,
    },
  });
  return holdDraftView(row);
}

/** LC-002, LC-005: a named person who did not draft it places the hold. */
export async function publishHoldDraft(
  tx: Tx,
  scope: HoldScope,
  approvers: NamedApproverPort,
  draftId: string,
): Promise<LocalePolicyLegalHoldDto> {
  const draft = await tx.privacy_legal_hold_drafts.findFirst({
    where: { id: draftId, ...owned(scope) },
  });
  if (!draft) throw localePolicyNotFound();
  if (draft.drafted_by === scope.actorId)
    throw new LifecycleRefusalException(
      'LOCALE.APPROVER.SELF',
      INVITE_APPROVER,
    );
  await requireNamedApprover(approvers, tx, scope);
  if (await isOwnSubject(tx, scope.tenantId, draft.subject_ref, scope.actorId))
    throw new LifecycleRefusalException('LOCALE.HOLD.SELF_SUBJECT');
  const published = await tx.privacy_legal_hold_publications.findFirst({
    where: { draft_id: draftId, ...owned(scope) },
  });
  if (published)
    throw new LifecycleRefusalException('LOCALE.LIFECYCLE.ALREADY_PUBLISHED');
  // LC-010: only the newest draft about this person in this school is placed.
  const newest = await tx.privacy_legal_hold_drafts.findFirst({
    where: { ...owned(scope), subject_ref: draft.subject_ref },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { id: true },
  });
  if (newest && newest.id !== draft.id)
    throw new LifecycleRefusalException('LOCALE.LIFECYCLE.STALE_BASE');
  const now = new Date();
  if (draft.expires_at && draft.expires_at <= now)
    throw new LifecycleRefusalException('LOCALE.HOLD.NOT_ACTIVE');
  const base = draft.supersedes_hold_id
    ? await tx.privacy_legal_holds.findFirst({
        where: { id: draft.supersedes_hold_id, ...owned(scope) },
      })
    : null;
  if (draft.supersedes_hold_id) {
    if (!base || !inForce(base, now))
      throw new LifecycleRefusalException('LOCALE.LIFECYCLE.STALE_BASE');
    if (base.created_by === scope.actorId)
      throw new LifecycleRefusalException('LOCALE.HOLD.LIFT_BY_PLACER');
  }
  const hold = await tx.privacy_legal_holds.create({
    data: {
      ...owned(scope),
      subject_ref: draft.subject_ref,
      ground: draft.ground,
      authority: draft.authority,
      expires_at: draft.expires_at,
      created_by: scope.actorId,
    },
  });
  await tx.privacy_legal_hold_publications.create({
    data: {
      ...owned(scope),
      hold_id: hold.id,
      draft_id: draft.id,
      drafted_by: draft.drafted_by,
      published_by: scope.actorId,
    },
  });
  await audit(tx, scope, 'privacy.hold.applied', hold.id);
  if (base)
    await releaseHold(tx, scope, base, {
      reason: draft.reason,
      evidenceRef: `draft:${draft.id}`,
      replacedBy: hold.id,
    });
  return holdView(hold);
}

/** LC-005: lifting is its own step, by a named person who did not place it. */
export async function liftHold(
  tx: Tx,
  scope: HoldScope,
  approvers: NamedApproverPort,
  holdId: string,
  dto: LocalePolicyLiftLegalHoldDto,
): Promise<LocalePolicyLegalHoldDto> {
  const where = { id: holdId, ...owned(scope) };
  const hold = await tx.privacy_legal_holds.findFirst({ where });
  if (!hold) throw localePolicyNotFound();
  await requireNamedApprover(approvers, tx, scope);
  if (hold.created_by === scope.actorId)
    throw new LifecycleRefusalException('LOCALE.HOLD.LIFT_BY_PLACER');
  if (await isOwnSubject(tx, scope.tenantId, hold.subject_ref, scope.actorId))
    throw new LifecycleRefusalException('LOCALE.HOLD.SELF_SUBJECT');
  if (!inForce(hold, new Date()))
    throw new LifecycleRefusalException('LOCALE.HOLD.NOT_ACTIVE');
  await releaseHold(tx, scope, hold, {
    reason: dto.reason,
    evidenceRef: dto.evidence_ref,
    replacedBy: null,
  });
  const released = await tx.privacy_legal_holds.findFirst({ where });
  if (!released) throw localePolicyNotFound();
  return holdView(released);
}
