import {
  selectProfileContract,
  type InstalledProfileContract,
} from './profile-contract-set.helper';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isReleaseActivationState } from '../release-activation/release-activation-states';
import { authorizeTransition } from './release-authority-widening.helper';
import { storedProfileStillTrusted } from './manifest-admission.helper';
import type {
  BootPolicy,
  ProfileManifestBody,
} from './release-authority.types';
import { prePrincipalResponseProven } from './pre-principal-response-evidence.helper';
import { profileEvidenceFindings } from './profile-evidence-admission.helper';
import {
  canonicalJson,
  isPlainObject,
  sha256Digest,
} from './release-authority-canonical.helper';
import {
  TransitionRefused,
  baselineOrderRefusal,
  decideTransition,
  isPreCommitFailure,
  requiresEnabledBaseline,
  transitionIdempotencyKey,
  transitionRequestDigest,
  type TransitionOutcome,
  type TransitionRequest,
} from './release-authority-transition.helper';
import { revokedKeyIds } from './release-authority-revocation.helper';

/**
 * Transaction body and intent lookup for `ReleaseAuthorityStore.transition`
 * (ADR-007 sections 5 and 7 / RELEASE-AUTH-AC-003). Runs inside the caller's
 * serializable transaction; time comes from the database clock.
 */
export async function commitTransition(
  tx: Prisma.TransactionClient,
  req: TransitionRequest,
  requestDigest: string,
  policy: BootPolicy | null,
  contract?: InstalledProfileContract,
): Promise<TransitionOutcome> {
  const activation = await tx.release_authority_activations.findUnique({
    where: { manifest_digest: req.manifest_digest },
  });
  if (!activation || activation.target_key !== req.target_key)
    throw new TransitionRefused('NOT_ADMITTED');
  const refusal = decideTransition(req.from, req.to, activation.cohort_id);
  if (refusal) throw new TransitionRefused(refusal);
  if (
    activation.state !== req.from ||
    activation.row_version !== req.expected_row_version
  ) {
    throw new TransitionRefused('CAS_CONFLICT');
  }
  const fence = await tx.release_authority_fences.findUnique({
    where: { target_key: req.target_key },
  });
  if (!fence) throw new TransitionRefused('FENCE_MISSING');
  const now = await databaseNow(tx);
  if (now.getTime() < fence.last_transition_at.getTime())
    throw new TransitionRefused('CLOCK_ROLLBACK');
  const manifest = await tx.release_authority_manifests.findUnique({
    where: { manifest_digest: req.manifest_digest },
  });
  if (req.recovery) {
    const envelope: unknown = manifest
      ? JSON.parse(manifest.manifest_bytes)
      : null;
    const body = isPlainObject(envelope) ? envelope.body : null;
    const predecessor =
      isPlainObject(body) && typeof body.predecessor_digest === 'string'
        ? await tx.release_authority_manifests.findUnique({
            where: { manifest_digest: body.predecessor_digest },
          })
        : null;
    if (
      !manifest ||
      manifest.kind !== 'PROFILE' ||
      !predecessor ||
      predecessor.kind !== 'PROFILE' ||
      predecessor.target_key !== req.target_key ||
      manifest.sequence === null ||
      predecessor.sequence === null ||
      manifest.sequence <= predecessor.sequence
    )
      throw new TransitionRefused('NOT_ADMITTED');
  }
  // D-CP-7: a key revoked at runtime for this target signs no receipt, even
  // though the installed boot policy still lists it.
  const revoked = await revokedKeyIds(tx, req.target_key);
  const livePolicy = policy && {
    ...policy,
    keys: policy.keys.map((k) =>
      revoked.has(k.key_id) ? { ...k, revoked: true } : k,
    ),
  };
  const authority = authorizeTransition(req, livePolicy, {
    manifest_sequence: manifest?.sequence ?? null,
    max_enabled_sequence: fence.max_enabled_sequence,
    now,
  });
  if (req.to === 'ENABLED') {
    const body =
      manifest &&
      livePolicy &&
      storedProfileStillTrusted(
        manifest.manifest_bytes,
        manifest.manifest_digest,
        livePolicy,
      );
    if (!body) throw new TransitionRefused('FORBIDDEN_EDGE');
    const selected = selectProfileContract(contract, body.scope);
    if (contract && !selected)
      throw new TransitionRefused('TAGGED_SCOPE_MISMATCH');
    if (
      body.scope.kind === 'PUBLICATION' &&
      (!prePrincipalResponseProven(body, selected, now) ||
        profileEvidenceFindings(
          body,
          selected,
          selected?.catalogue_digest ?? '',
          now,
        ).length > 0)
    )
      throw new TransitionRefused('FORBIDDEN_EDGE');
  }
  if (requiresEnabledBaseline(req.from, req.to, activation.cohort_id)) {
    const baselines = await verifiedPublicationBaselines(
      tx,
      req.target_key,
      livePolicy,
      'ENABLED',
    );
    const order = baselineOrderRefusal(req.target_key, baselines, now);
    if (order) throw new TransitionRefused(order);
    const body =
      manifest &&
      livePolicy &&
      storedProfileStillTrusted(
        manifest.manifest_bytes,
        manifest.manifest_digest,
        livePolicy,
      );
    if (
      !body ||
      !body.cohort ||
      body.cohort.cohort_id !== activation.cohort_id ||
      body.scope.kind === 'PUBLICATION'
    )
      throw new TransitionRefused('TAGGED_SCOPE_MISMATCH');
    const selected = selectProfileContract(contract, body.scope);
    if (
      contract &&
      (!selected || canonicalJson(selected.scope) !== canonicalJson(body.scope))
    )
      throw new TransitionRefused('TAGGED_SCOPE_MISMATCH');
    // The installed kind contract never authorizes a concrete tenant/school.
    // Bind staging to the signed profile and the exact committed membership.
    const scope = body.scope;
    const revision = await tx.release_authority_cohort_revisions.findFirst({
      where: { target_key: req.target_key, cohort_id: body.cohort.cohort_id },
      orderBy: { revision: 'desc' },
    });
    if (!revision || revision.revision !== body.cohort.revision)
      throw new TransitionRefused('TAGGED_SCOPE_MISMATCH');
    const members = await tx.release_authority_cohort_assignments.findMany({
      where: {
        target_key: req.target_key,
        cohort_id: body.cohort.cohort_id,
        revision: body.cohort.revision,
        tenant_id: scope.tenant_id,
        school_id: scope.kind === 'SCHOOL' ? scope.leaf_school_id : null,
        effective_from: { lte: now },
        effective_to: { gt: now },
      },
      take: 1001,
    });
    if (
      members.length === 0 ||
      members.length > 1000 ||
      sha256Digest(
        canonicalJson(
          members.map(({ tenant_id, school_id }) => ({ tenant_id, school_id })),
        ),
      ) !== revision.membership_digest
    )
      throw new TransitionRefused('TAGGED_SCOPE_MISMATCH');
  }
  const generation = fence.generation + 1n;
  const effectId = randomUUID();
  const audit = await tx.release_authority_audit.create({
    data: {
      target_key: req.target_key,
      manifest_digest: req.manifest_digest,
      action: 'TRANSITION',
      from_state: req.from,
      to_state: req.to,
      intent_id: req.intent_id,
      idempotency_key: transitionIdempotencyKey(req),
      request_id: req.request_id,
      effect_id: effectId,
      generation,
      actor_ref: req.actor_ref,
      request_digest: requestDigest,
      owner_receipt_digest: authority.owner_receipt_digest,
      anti_rollback_approved: authority.anti_rollback_approved,
    },
  });
  const fenced = await tx.release_authority_fences.updateMany({
    where: { target_key: req.target_key, generation: fence.generation },
    data: {
      generation,
      last_transition_at: now,
      max_enabled_sequence: authority.max_enabled_sequence,
    },
  });
  const moved = await tx.release_authority_activations.updateMany({
    where: {
      manifest_digest: req.manifest_digest,
      state: req.from,
      row_version: req.expected_row_version,
    },
    data: {
      state: req.to,
      row_version: { increment: 1 },
      last_audit_id: audit.id,
      updated_at: now,
    },
  });
  if (fenced.count !== 1 || moved.count !== 1)
    throw new TransitionRefused('CAS_CONFLICT');
  return {
    outcome: 'COMMITTED',
    state: req.to,
    generation,
    effect_id: effectId,
  };
}

type StepUpConsume = (tx: Prisma.TransactionClient) => Promise<boolean>;

/**
 * `ReleaseAuthorityStore.transition`: a lost response is replayed by intent,
 * otherwise one serializable transaction commits the transition. ADR-007
 * Amendment 4 ruling R1: with `consume`, the operator's step-up bound to
 * exactly this transition is spent as the FIRST statement of that
 * transaction (a rollback leaves it unspent); a replay spends it in a
 * transaction of its own before answering. An unspendable step-up refuses.
 */
export async function runTransition(
  prisma: PrismaService,
  req: TransitionRequest,
  policy: BootPolicy | null,
  contract?: InstalledProfileContract,
  consume?: StepUpConsume,
): Promise<TransitionOutcome> {
  const requestDigest = transitionRequestDigest(req);
  const prior = await lookupTransition(prisma, req.intent_id, requestDigest);
  if (prior) {
    if (!consume) return prior;
    const spent = await prisma.$transaction((tx) => consume(tx));
    return spent
      ? prior
      : { outcome: 'REFUSED', code: 'OPERATOR_SESSION_REQUIRED' };
  }
  try {
    return await prisma.$transaction(
      async (tx) => {
        if (consume && !(await consume(tx)))
          throw new TransitionRefused('OPERATOR_SESSION_REQUIRED');
        return commitTransition(tx, req, requestDigest, policy, contract);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    const preCommit = isPreCommitFailure(error);
    if (preCommit === 'INTENT_CONFLICT') {
      return (
        (await lookupTransition(prisma, req.intent_id, requestDigest)) ?? {
          outcome: 'REFUSED',
          code: 'INTENT_CONFLICT',
        }
      );
    }
    if (preCommit === 'UNAVAILABLE') return { outcome: 'UNAVAILABLE' };
    if (preCommit) return { outcome: 'REFUSED', code: preCommit };
    try {
      const reconciled = await lookupTransition(
        prisma,
        req.intent_id,
        requestDigest,
      );
      if (reconciled) return reconciled;
    } catch {
      // Fall through: the outcome cannot be proven either way.
    }
    return { outcome: 'INDETERMINATE', intent_id: req.intent_id };
  }
}

/** A lost response is looked up by its intent, never repeated (ADR-007 section 5). */
export async function lookupTransition(
  prisma: PrismaService,
  intentId: string,
  requestDigest: string,
): Promise<TransitionOutcome | null> {
  const audit = await prisma.release_authority_audit.findUnique({
    where: { intent_id: intentId },
  });
  if (!audit) return null;
  if (
    audit.request_digest !== requestDigest ||
    audit.action !== 'TRANSITION' ||
    !isReleaseActivationState(audit.to_state)
  ) {
    return { outcome: 'REFUSED', code: 'INTENT_CONFLICT' };
  }
  return {
    outcome: 'REPLAYED',
    state: audit.to_state,
    generation: audit.generation,
    effect_id: audit.effect_id,
  };
}

export async function databaseNow(tx: Prisma.TransactionClient): Promise<Date> {
  const rows = await tx.$queryRaw<{ now: Date }[]>`SELECT now() AS now`;
  return rows[0].now;
}

/** More cohort-free rows than this is never a baseline question: it fails closed. */
const MAX_COHORT_FREE_ROWS = 64;

/**
 * ADR-007 sections 6 and 7: the baseline is the cohort-free `ENABLED`
 * `PUBLICATION` manifest, and only that. A cohort-free manifest of another
 * scope (an admissible `TENANT` or `SCHOOL` manifest is never served
 * cohort-free, D10-3) is not a baseline: it must neither count nor make the
 * baseline ambiguous (review F6 (i)).
 *
 * Reads the target's cohort-free activations in `state`, re-verifies each
 * stored body under `policy` and returns the bodies whose verified scope is
 * `PUBLICATION`. A row that does not verify (altered or unsigned bytes, a
 * revoked key, a missing manifest, no policy) cannot be shown to be of another
 * scope, so it stays in the list as `null` and the caller denies (missing,
 * corrupt or ambiguous authority denies the dependent operation). So does a
 * target with more cohort-free rows than `MAX_COHORT_FREE_ROWS`.
 */
export async function verifiedPublicationBaselines(
  tx: Prisma.TransactionClient,
  targetKey: string,
  policy: BootPolicy | null,
  state: string | { in: string[] },
): Promise<(ProfileManifestBody | null)[]> {
  const rows = await tx.release_authority_activations.findMany({
    where: { target_key: targetKey, cohort_id: null, state },
    select: { manifest_digest: true },
    orderBy: { manifest_digest: 'asc' },
    take: MAX_COHORT_FREE_ROWS + 1,
  });
  if (rows.length > MAX_COHORT_FREE_ROWS) return [null, null];
  const baselines: (ProfileManifestBody | null)[] = [];
  for (const row of rows) {
    const stored = await tx.release_authority_manifests.findUnique({
      where: { manifest_digest: row.manifest_digest },
    });
    const body =
      stored &&
      policy &&
      stored.kind === 'PROFILE' &&
      stored.target_key === targetKey
        ? storedProfileStillTrusted(
            stored.manifest_bytes,
            stored.manifest_digest,
            policy,
          )
        : null;
    if (body === null || body.scope.kind === 'PUBLICATION')
      baselines.push(body);
  }
  return baselines;
}
