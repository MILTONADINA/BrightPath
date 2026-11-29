/**
 * ADR-007 D-CP-8 cohort change, run inside the caller's serializable
 * transaction. The submitted membership must hash to the signed digest; the
 * server classifies the change by D-CP-5 effective authority (never by list
 * size or a document claim), then requires a root-class signature for any
 * widening and an online owner-key signature for pure narrowing. The new
 * revision row, the fence step and every changed scope's assignment row commit
 * together; the database refuses a revision that is not exactly the next one.
 */
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import type { AdmissionContext } from './manifest-admission.helper';
import type { CohortAssignment } from './profile-selector.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  authorityOf,
  currentAssignments,
  liveManifests,
} from './release-authority-cohort-authority.helper';
import {
  COHORT_CHANGE_SCHEMA,
  ControlWriteRace,
  cohortChangeIdempotencyKey,
  parseCohortChange,
  scopeKey,
  verifyControlSignature,
  type CohortMember,
} from './release-authority-control-document.helper';
import { revokedKeyIds } from './release-authority-revocation.helper';
import { databaseNow } from './release-authority-store-transition.helper';
import { classifyCohortAuthority } from './release-authority-widening.helper';
import { deploymentTargetKey } from './release-authority.types';

/** Assignments end only by a later revision; the document carries no time. */
export const OPEN_ENDED_ASSIGNMENT = new Date('9999-12-31T00:00:00Z');

export type CohortChangeOutcome =
  | {
      outcome: 'COMMITTED' | 'REPLAYED';
      effect_id: string;
      generation: bigint;
      revision: number;
      classification: string;
    }
  | { outcome: 'REFUSED'; code: string; findings?: string[] };

export async function commitCohortChange(
  tx: Prisma.TransactionClient,
  bytes: string,
  membership: string,
  ctx: AdmissionContext,
  principal: string,
): Promise<CohortChangeOutcome> {
  const targetKey = deploymentTargetKey(ctx.target);
  const digest = sha256Digest(bytes);
  const doc = parseCohortChange(bytes, membership, targetKey);
  if (!doc.ok || !doc.members)
    return {
      outcome: 'REFUSED',
      code: 'DOCUMENT_INVALID',
      findings: doc.ok ? [] : doc.findings,
    };
  const {
    cohort_id: cohortId,
    expected_revision: expected,
    new_revision: revision,
  } = doc.body;
  const prior = await tx.release_authority_cohort_revisions.findUnique({
    where: {
      target_key_cohort_id_revision: {
        target_key: targetKey,
        cohort_id: cohortId,
        revision,
      },
    },
  });
  if (prior) {
    return prior.document_digest === digest
      ? {
          outcome: 'REPLAYED',
          effect_id: prior.effect_id,
          generation: prior.generation,
          revision,
          classification: prior.classification,
        }
      : { outcome: 'REFUSED', code: 'REVISION_STALE' };
  }
  const top = await tx.release_authority_cohort_revisions.findFirst({
    where: { target_key: targetKey, cohort_id: cohortId },
    orderBy: { revision: 'desc' },
    select: { revision: true },
  });
  if (expected !== (top?.revision ?? 0))
    return { outcome: 'REFUSED', code: 'REVISION_STALE' };
  const fence = await tx.release_authority_fences.findUnique({
    where: { target_key: targetKey },
  });
  const now = await databaseNow(tx);
  if (fence && now.getTime() < fence.last_transition_at.getTime())
    return { outcome: 'REFUSED', code: 'CLOCK_ROLLBACK' };
  const before = await currentAssignments(tx, targetKey);
  const manifests = await liveManifests(tx, targetKey, now, ctx);
  if (!before || !manifests)
    return { outcome: 'REFUSED', code: 'COHORT_SET_TOO_LARGE' };

  const next = new Map(doc.members.map((m) => [scopeKey(m), m]));
  if (
    before.some(
      (a) =>
        next.has(scopeKey(a)) &&
        a.cohort_id !== null &&
        a.cohort_id !== cohortId,
    )
  )
    return { outcome: 'REFUSED', code: 'SCOPE_IN_OTHER_COHORT' };
  const affected = new Map<string, CohortMember>(next);
  for (const a of before)
    if (a.cohort_id === cohortId)
      affected.set(scopeKey(a), {
        tenant_id: a.tenant_id,
        school_id: a.school_id,
      });
  const generation = (fence?.generation ?? 0n) + 1n;
  const written: CohortAssignment[] = [...affected].map(([key, scope]) => ({
    ...scope,
    cohort_id: next.has(key) ? cohortId : null,
    revision,
    generation: Number(generation),
    effective_from: now,
    effective_to: OPEN_ENDED_ASSIGNMENT,
  }));
  const after = [
    ...before.filter((a) => !affected.has(scopeKey(a))),
    ...written,
  ];
  const grants = (rows: readonly CohortAssignment[]) =>
    new Map(
      [...affected].map(
        ([key, scope]) =>
          [
            key,
            authorityOf(rows, scope, manifests, ctx, targetKey, now),
          ] as const,
      ),
    );
  const classification = classifyCohortAuthority(grants(before), grants(after));
  if (classification === 'INDETERMINATE')
    return { outcome: 'REFUSED', code: 'COHORT_AUTHORITY_INDETERMINATE' };
  // D10-3/D10-6: a cohort removal needs the owner's emergency-disable
  // signature, which a release-approver (online owner) key never gives. No
  // such signer class is installed, so a removal keeps requiring the root class.
  const removal = written.some((w) => w.cohort_id === null);
  const root = classification === 'WIDENING' || removal;
  const signed = verifyControlSignature(
    COHORT_CHANGE_SCHEMA,
    doc.raw,
    doc.signatures,
    ctx.policy,
    await revokedKeyIds(tx, targetKey),
    root ? 'ROOT' : 'ONLINE_OWNER',
  );
  if (!signed.ok)
    return {
      outcome: 'REFUSED',
      code: root ? 'ROOT_SIGNATURE_REQUIRED' : 'OWNER_SIGNATURE_REQUIRED',
      findings: signed.findings,
    };

  const current =
    fence ??
    (await tx.release_authority_fences.create({
      data: {
        target_key: targetKey,
        generation: 0n,
        last_transition_at: new Date(0),
      },
    }));
  const fenced = await tx.release_authority_fences.updateMany({
    where: { target_key: targetKey, generation: current.generation },
    data: { generation, last_transition_at: now },
  });
  if (fenced.count !== 1) throw new ControlWriteRace();
  const effectId = randomUUID();
  await tx.release_authority_cohort_revisions.create({
    data: {
      target_key: targetKey,
      cohort_id: cohortId,
      revision,
      membership_digest: doc.body.membership_digest,
      document_digest: digest,
      document_bytes: bytes,
      signer_key_ids: signed.signers,
      classification,
      idempotency_key: cohortChangeIdempotencyKey(
        targetKey,
        cohortId,
        revision,
        digest,
      ),
      actor_ref: principal,
      effect_id: effectId,
      generation,
      committed_at: now,
    },
  });
  if (written.length > 0) {
    await tx.release_authority_cohort_assignments.createMany({
      data: written.map((w) => ({
        target_key: targetKey,
        tenant_id: w.tenant_id,
        school_id: w.school_id,
        cohort_id: w.cohort_id,
        revision,
        generation,
        effective_from: now,
        effective_to: OPEN_ENDED_ASSIGNMENT,
      })),
    });
  }
  return {
    outcome: 'COMMITTED',
    effect_id: effectId,
    generation,
    revision,
    classification,
  };
}
