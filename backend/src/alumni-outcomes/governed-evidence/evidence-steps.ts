import type { Prisma } from '@prisma/client';
import {
  auditAlumniOutcomes,
  leafWhere,
} from '../alumni-outcomes-scope.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import { collectionAllowed } from '../alumni-metric-definition.helper';
import type {
  EvidenceFamily,
  EvidenceReceiptReader,
  NamedEvidenceApprover,
} from './evidence-contract';
import {
  EvidenceApprovalRefusal,
  assertNamedApprover,
  assertReceipt,
  conflict,
  receiptDigest,
  unavailable,
} from './evidence-guard';
import { frozenValues, publishedData } from './evidence-stored-shape';
import { derive } from './evidence-projection';

export interface EvidenceBindings {
  reader: EvidenceReceiptReader;
  approvers: NamedEvidenceApprover;
  now: Date;
}

/** Creator step: bind the exact receipt. Needs no approver, shows nothing. */
export async function submitEvidence(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  family: EvidenceFamily,
  receiptId: string,
  { reader, now }: EvidenceBindings,
) {
  const receipt = assertReceipt(
    await reader.loadVerified(tx, ctx, family, receiptId),
    ctx,
    family,
    receiptId,
    now,
  );
  const digest = receiptDigest(receipt);
  const prior = await tx.alumni_evidence_submissions.findFirst({
    where: { ...leafWhere(ctx), id: receiptId, family },
  });
  if (prior) {
    if (prior.receipt_digest !== digest) {
      conflict('ALUMNI.EVIDENCE.REPLAY_CONFLICT');
    }
    return {
      submission_id: prior.id,
      subject_key: prior.subject_key,
      policy_version_ref: prior.policy_version_ref,
      replayed: true,
    };
  }
  const { subjectKey } = await derive(tx, ctx, receipt, now);
  const expires = Math.min(
    receipt.expiresAt.getTime(),
    receipt.policy.effectiveUntil.getTime(),
  );
  await tx.alumni_evidence_submissions.create({
    data: {
      ...leafWhere(ctx),
      id: receipt.id,
      family,
      subject_key: subjectKey,
      receipt_digest: digest,
      policy_version_ref: receipt.policy.versionRef,
      supersedes_submission_id: receipt.supersedesRef,
      snapshot_at: receipt.snapshotAt,
      expires_at: new Date(expires),
      reason: receipt.reason,
      submitted_by: ctx.actorId,
    },
  });
  await auditAlumniOutcomes(
    tx,
    ctx,
    'alumni.evidence.submitted',
    { type: 'alumni_governed_evidence', id: receipt.id },
    {
      digest,
      family,
      policy_version_ref: receipt.policy.versionRef,
      source_inventory_ref: receipt.policy.sourceInventoryRef,
      source_evidence_ref: receipt.sourceEvidenceRef,
      methodology_ref: receipt.policy.methodologyRef,
      reason: receipt.reason,
    },
  );
  return {
    submission_id: receipt.id,
    subject_key: subjectKey,
    policy_version_ref: receipt.policy.versionRef,
    replayed: false,
  };
}

/** Reviewer step: a school-named person other than the creator publishes. */
export async function publishEvidence(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  family: EvidenceFamily,
  submissionId: string,
  { reader, approvers, now }: EvidenceBindings,
) {
  const submission = await tx.alumni_evidence_submissions.findFirst({
    where: { ...leafWhere(ctx), id: submissionId, family },
  });
  if (!submission) unavailable('ALUMNI.EVIDENCE.UNAVAILABLE');
  await assertNamedApprover(approvers, ctx, family, ctx.actorId, tx);
  if (submission.submitted_by === ctx.actorId) {
    throw new EvidenceApprovalRefusal(
      'ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED',
      ctx,
      family,
    );
  }
  const existing = await tx.alumni_evidence_publications.findFirst({
    where: { ...leafWhere(ctx), submission_id: submissionId },
  });
  if (existing) {
    return {
      version_id: existing.id,
      version: existing.version,
      state: existing.state,
      replayed: true,
    };
  }
  const receipt = assertReceipt(
    await reader.loadVerified(tx, ctx, family, submissionId),
    ctx,
    family,
    submissionId,
    now,
  );
  // Work in flight keeps the version it started on: the reviewer publishes the
  // exact receipt and policy version the creator submitted, or nothing.
  if (receiptDigest(receipt) !== submission.receipt_digest) {
    conflict('ALUMNI.EVIDENCE.SOURCE_CHANGED');
  }
  await assertNamedApprover(
    approvers,
    ctx,
    family,
    receipt.policy.publishedBy,
    tx,
  );
  const inForce = await tx.alumni_evidence_publications.findFirst({
    where: {
      ...leafWhere(ctx),
      family,
      subject_key: submission.subject_key,
    },
    orderBy: { version: 'desc' },
  });
  if (
    (inForce?.submission_id ?? null) !== submission.supersedes_submission_id
  ) {
    conflict('ALUMNI.EVIDENCE.VERSION_CONFLICT');
  }
  // The existing readers pick the latest as_of, so a correction must be newer.
  if (inForce && submission.snapshot_at <= inForce.snapshot_at) {
    conflict('ALUMNI.EVIDENCE.STALE_SNAPSHOT');
  }
  const derived = await derive(tx, ctx, receipt, now);
  await derived.write();
  const state = derived.disclosed ? 'AVAILABLE' : 'WITHHELD';
  const version = (inForce?.version ?? 0) + 1;
  const published = await tx.alumni_evidence_publications.create({
    data: {
      ...leafWhere(ctx),
      submission_id: submission.id,
      family,
      subject_key: submission.subject_key,
      version,
      supersedes_publication_id: inForce?.id ?? null,
      state,
      ...(derived.disclosed && frozenValues(family, derived.disclosed)),
      policy_version_ref: submission.policy_version_ref,
      snapshot_at: submission.snapshot_at,
      expires_at: submission.expires_at,
      submitted_by: submission.submitted_by,
      published_by: ctx.actorId,
    },
  });
  await auditAlumniOutcomes(
    tx,
    ctx,
    'alumni.evidence.published',
    { type: 'alumni_governed_evidence', id: submission.id },
    {
      digest: submission.receipt_digest,
      family,
      version,
      state,
      policy_version_ref: submission.policy_version_ref,
      supersedes_publication_id: inForce?.id ?? null,
      reason: submission.reason,
    },
  );
  return { version_id: published.id, version, state, replayed: false };
}

/** At most this many subjects of one family are checked in a single read. */
const MAX_SUBJECTS = 500;

/** Subjects the school has ever published; in force or not is decided per one. */
export async function publishedSubjects(
  db: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  family: EvidenceFamily,
): Promise<string[]> {
  const rows = await db.alumni_evidence_publications.findMany({
    where: { ...leafWhere(ctx), family },
    distinct: ['subject_key'],
    select: { subject_key: true },
    orderBy: { subject_key: 'asc' },
    take: MAX_SUBJECTS + 1,
  });
  if (rows.length > MAX_SUBJECTS) {
    unavailable('ALUMNI.EVIDENCE.TOO_MANY_SUBJECTS');
  }
  return rows.map((row) => row.subject_key);
}

/** The read consumers bind to: the version in force for the caller's school. */
export async function readEvidence(
  db: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  family: EvidenceFamily,
  subjectKey: string,
  now: Date,
) {
  const latest = await db.alumni_evidence_publications.findFirst({
    where: { ...leafWhere(ctx), family, subject_key: subjectKey },
    orderBy: { version: 'desc' },
  });
  // An expired or withdrawn latest version never falls back to an older one.
  if (!latest || latest.expires_at <= now) {
    unavailable('ALUMNI.EVIDENCE.NOT_IN_FORCE');
  }
  // A record ended or withdrawn after publication stops being shown.
  if (family === 'JOURNEY') {
    const ended = await db.alumni_journey_record_endings.findFirst({
      where: { ...leafWhere(ctx), record_id: latest.submission_id },
    });
    if (ended) unavailable('ALUMNI.EVIDENCE.NOT_IN_FORCE');
  }
  if (family === 'METRIC_VALUES') {
    const definition = await db.alumni_metric_definitions.findFirst({
      where: { ...leafWhere(ctx), id: subjectKey },
    });
    if (
      !definition ||
      !collectionAllowed({
        ...definition,
        state: definition.state === 'ACTIVE' ? 'ACTIVE' : 'WITHDRAWN',
      })
    ) {
      unavailable('ALUMNI.EVIDENCE.NOT_IN_FORCE');
    }
  }
  return {
    version_id: latest.id,
    /** Id of the legacy-table row this version wrote (metric and journey). */
    submission_id: latest.submission_id,
    version: latest.version,
    supersedes_version_id: latest.supersedes_publication_id,
    policy_version_ref: latest.policy_version_ref,
    as_of: latest.snapshot_at,
    expires_at: latest.expires_at,
    state: latest.state,
    data:
      latest.state === 'AVAILABLE'
        ? publishedData(family, subjectKey, latest)
        : null,
  };
}
