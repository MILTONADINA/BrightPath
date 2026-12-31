/**
 * FR-018: the wire prerequisite family of the governed lifecycle. A person
 * enters the values (no receipt reader supplies them), a different school-named
 * person publishes the exact draft, and only the publication writes the
 * prerequisite row the wire reads. Nothing here updates or deletes.
 */
import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { isSupportedCurrencyCode } from '../../common/iso-currency';
import {
  auditAlumniOutcomes,
  boundedLimit,
  leafWhere,
} from '../alumni-outcomes-scope.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import { requestDigest } from '../alumni-outcomes-intent.helper';
import type { NamedEvidenceApprover } from './evidence-contract';
import {
  EvidenceApprovalRefusal,
  assertNamedApprover,
  conflict,
  unavailable,
} from './evidence-guard';
import { storedWireDraft } from './evidence-stored-shape';
import { latestPublication } from './evidence-history';

const FAMILY = 'WIRE_PREREQUISITE';

const TEXT_FIELDS = [
  'country_code',
  'currency',
  'account_ownership_ref',
  'compliance_ref',
  'fees_fx_ref',
  'callback_reconciliation_ref',
  'refund_recovery_ref',
  'verified_at',
  'valid_until',
] as const;

export type WirePrerequisiteValues = Record<
  (typeof TEXT_FIELDS)[number],
  string
>;

export interface WirePrerequisiteDraft extends WirePrerequisiteValues {
  intent_id: string;
  policy_version_ref: string;
  reason: string;
  supersedes_id?: string;
}

const subjectKey = (country: string, currency: string) =>
  `${country}:${currency}`;

function valuesOf(source: WirePrerequisiteValues): WirePrerequisiteValues {
  return {
    country_code: source.country_code,
    currency: source.currency,
    account_ownership_ref: source.account_ownership_ref,
    compliance_ref: source.compliance_ref,
    fees_fx_ref: source.fees_fx_ref,
    callback_reconciliation_ref: source.callback_reconciliation_ref,
    refund_recovery_ref: source.refund_recovery_ref,
    verified_at: source.verified_at,
    valid_until: source.valid_until,
  };
}

/** The stored draft, or null when the row does not hold one. */
function storedValues(row: {
  payload: Prisma.JsonValue;
  country_code: string | null;
  currency: string | null;
  verified_at: Date | null;
  expires_at: Date;
}): WirePrerequisiteValues | null {
  const { payload } = row;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }
  const text = (field: string) => {
    const value = payload[field];
    return typeof value === 'string' ? value : '';
  };
  const values = {
    country_code: row.country_code ?? '',
    currency: row.currency ?? '',
    account_ownership_ref: text('account_ownership_ref'),
    compliance_ref: text('compliance_ref'),
    fees_fx_ref: text('fees_fx_ref'),
    callback_reconciliation_ref: text('callback_reconciliation_ref'),
    refund_recovery_ref: text('refund_recovery_ref'),
    verified_at: row.verified_at?.toISOString() ?? '',
    valid_until: row.expires_at.toISOString(),
  };
  return TEXT_FIELDS.every((field) => values[field]) ? values : null;
}

function digestOf(
  values: WirePrerequisiteValues,
  meta: {
    policy_version_ref: string;
    reason: string;
    supersedes_id: string | null;
  },
): string {
  return requestDigest({ ...values, ...meta });
}

export async function draftWirePrerequisite(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  draft: WirePrerequisiteDraft,
  now: Date,
) {
  const values = valuesOf(draft);
  const verified = new Date(values.verified_at);
  const until = new Date(values.valid_until);
  if (
    !isSupportedCurrencyCode(values.currency) ||
    !(verified.getTime() <= now.getTime()) ||
    !(now.getTime() < until.getTime())
  ) {
    throw new BadRequestException({
      code: 'ALUMNI.WIRE.PREREQUISITE_INVALID',
      message:
        'Use a supported currency, a past verification and a future expiry.',
    });
  }
  // Instants are stored typed, so the digest is taken over their one spelling.
  values.verified_at = verified.toISOString();
  values.valid_until = until.toISOString();
  const {
    country_code,
    currency,
    verified_at: _verifiedAt,
    valid_until: _validUntil,
    ...payload
  } = values;
  const supersedes = draft.supersedes_id ?? null;
  const digest = digestOf(values, {
    policy_version_ref: draft.policy_version_ref,
    reason: draft.reason,
    supersedes_id: supersedes,
  });
  const prior = await tx.alumni_evidence_submissions.findFirst({
    where: { ...leafWhere(ctx), id: draft.intent_id, family: FAMILY },
  });
  if (prior) {
    if (prior.receipt_digest !== digest) {
      conflict('ALUMNI.EVIDENCE.REPLAY_CONFLICT');
    }
    return { id: prior.id, replayed: true };
  }
  await tx.alumni_evidence_submissions.create({
    data: {
      ...leafWhere(ctx),
      id: draft.intent_id,
      family: FAMILY,
      subject_key: subjectKey(values.country_code, values.currency),
      receipt_digest: digest,
      policy_version_ref: draft.policy_version_ref,
      supersedes_submission_id: supersedes,
      snapshot_at: now,
      expires_at: until,
      reason: draft.reason,
      submitted_by: ctx.actorId,
      payload: storedWireDraft(payload),
      country_code,
      currency,
      verified_at: verified,
    },
  });
  await auditAlumniOutcomes(
    tx,
    ctx,
    'alumni.evidence.submitted',
    { type: 'alumni_wire_prerequisite', id: draft.intent_id },
    { digest, family: FAMILY, policy_version_ref: draft.policy_version_ref },
  );
  return { id: draft.intent_id, replayed: false };
}

export async function publishWirePrerequisite(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  id: string,
  approvers: NamedEvidenceApprover,
  now: Date,
) {
  const draft = await tx.alumni_evidence_submissions.findFirst({
    where: { ...leafWhere(ctx), id, family: FAMILY },
  });
  if (!draft) unavailable('ALUMNI.EVIDENCE.UNAVAILABLE');
  await assertNamedApprover(approvers, ctx, FAMILY, ctx.actorId, tx);
  if (draft.submitted_by === ctx.actorId) {
    throw new EvidenceApprovalRefusal(
      'ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED',
      ctx,
      FAMILY,
    );
  }
  const existing = await tx.alumni_evidence_publications.findFirst({
    where: { ...leafWhere(ctx), submission_id: id },
  });
  if (existing) {
    return { id, version: existing.version, replayed: true };
  }
  const values = storedValues(draft);
  const meta = {
    policy_version_ref: draft.policy_version_ref,
    reason: draft.reason,
    supersedes_id: draft.supersedes_submission_id,
  };
  if (!values || digestOf(values, meta) !== draft.receipt_digest) {
    conflict('ALUMNI.EVIDENCE.SOURCE_CHANGED');
  }
  if (draft.expires_at <= now) unavailable('ALUMNI.EVIDENCE.POLICY_REQUIRED');
  const inForce = await latestPublication(tx, ctx, FAMILY, draft.subject_key);
  const supersedes = draft.supersedes_submission_id ?? null;
  if ((inForce?.submission_id ?? null) !== supersedes) {
    conflict('ALUMNI.EVIDENCE.VERSION_CONFLICT');
  }
  await tx.alumni_wire_prerequisites.create({
    data: {
      ...leafWhere(ctx),
      ...values,
      id,
      verified_at: new Date(values.verified_at),
      valid_until: new Date(values.valid_until),
    },
  });
  const version = (inForce?.version ?? 0) + 1;
  await tx.alumni_evidence_publications.create({
    data: {
      ...leafWhere(ctx),
      submission_id: id,
      family: FAMILY,
      subject_key: draft.subject_key,
      version,
      supersedes_publication_id: inForce?.id ?? null,
      state: 'AVAILABLE',
      policy_version_ref: draft.policy_version_ref,
      snapshot_at: draft.snapshot_at,
      expires_at: draft.expires_at,
      submitted_by: draft.submitted_by,
      published_by: ctx.actorId,
    },
  });
  await auditAlumniOutcomes(
    tx,
    ctx,
    'alumni.evidence.published',
    { type: 'alumni_wire_prerequisite', id },
    {
      digest: draft.receipt_digest,
      family: FAMILY,
      version,
      supersedes_publication_id: inForce?.id ?? null,
    },
  );
  return { id, version, replayed: false };
}

/**
 * The wire's only reader: the row the latest publication names. A lapsed row is
 * returned so it is reported stale; no older version or unpublished row is read.
 */
export async function wirePrerequisiteInForce(
  db: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  country: string,
  currency: string,
) {
  const inForce = await latestPublication(
    db,
    ctx,
    FAMILY,
    subjectKey(country, currency),
  );
  if (!inForce) return null;
  return db.alumni_wire_prerequisites.findFirst({
    where: { ...leafWhere(ctx), id: inForce.submission_id },
  });
}

/** Drafts and published versions, keyset paged by id. */
export async function listWirePrerequisites(
  db: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  query: { limit?: number; after?: string },
  now: Date,
) {
  const limit = boundedLimit(query.limit);
  const rows = await db.alumni_evidence_submissions.findMany({
    where: {
      ...leafWhere(ctx),
      family: FAMILY,
      ...(query.after && { id: { gt: query.after } }),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  const published = await db.alumni_evidence_publications.findMany({
    where: {
      ...leafWhere(ctx),
      family: FAMILY,
      submission_id: { in: page.map((row) => row.id) },
    },
    // At most one publication per submission of the page.
    take: page.length,
  });
  const latest = await db.alumni_evidence_publications.findMany({
    where: {
      ...leafWhere(ctx),
      family: FAMILY,
      subject_key: { in: page.map((row) => row.subject_key) },
    },
    distinct: ['subject_key'],
    orderBy: [{ subject_key: 'asc' }, { version: 'desc' }],
    // One latest version per subject of the page.
    take: page.length,
  });
  return {
    data: page.map((row) => {
      const version = published.find((p) => p.submission_id === row.id);
      const values = storedValues(row);
      return {
        id: row.id,
        ...values,
        policy_version_ref: row.policy_version_ref,
        reason: row.reason,
        supersedes_id: row.supersedes_submission_id ?? null,
        drafted_by: row.submitted_by,
        state: version ? ('PUBLISHED' as const) : ('DRAFT' as const),
        version: version?.version ?? null,
        in_force:
          row.expires_at > now &&
          latest.some((p) => p.submission_id === row.id),
      };
    }),
    next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    pagination: 'LIVE_KEYSET' as const,
  };
}
