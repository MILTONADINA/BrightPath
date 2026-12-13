/**
 * ADR-007 D-CP-5 / D-CP-8: effective-authority inputs for a cohort change,
 * read inside the caller's serializable transaction. Classification compares
 * what each affected principal would actually be served (the exact selector
 * and cohort resolver the gate uses) before and after the change, as
 * server-derived operation/channel/policy grant tuples from verified signed
 * manifest bytes. Anything unresolved is null (INDETERMINATE), never empty.
 */
import { Prisma } from '@prisma/client';
import {
  storedProfileStillTrusted,
  type AdmissionContext,
} from './manifest-admission.helper';
import { INSTALLED_PRE_PRINCIPAL_EXECUTION_IDS as PRE_PRINCIPAL_EXECUTION_IDS } from '../common/release-pre-principal-ids';
import {
  resolveCohort,
  selectProfile,
  type CohortAssignment,
  type CohortContext,
} from './profile-selector.helper';
import { canonicalJson } from './release-authority-canonical.helper';
import type { CohortMember } from './release-authority-control-document.helper';
import { LIVE_ACTIVATION_CEILING } from './release-authority-snapshot-bound.helper';
import { isReleaseActivationState } from '../release-activation/release-activation-states';
import type { SelectableManifest } from './release-authority.types';

/** Largest current assignment set of one target a cohort change will evaluate. */
export const COHORT_ASSIGNMENT_CEILING = 10_000;

/** Newest-generation rows of every exact scope of the target; null over the ceiling. */
export async function currentAssignments(
  tx: Prisma.TransactionClient,
  targetKey: string,
): Promise<CohortAssignment[] | null> {
  const rows = await tx.$queryRaw<
    {
      tenant_id: string;
      school_id: string | null;
      cohort_id: string | null;
      revision: number;
      generation: bigint | number;
      effective_from: Date;
      effective_to: Date;
    }[]
  >`
    SELECT a.tenant_id::text AS tenant_id, a.school_id::text AS school_id, a.cohort_id, a.revision,
      a.generation, a.effective_from, a.effective_to
    FROM public.release_authority_cohort_assignments a
    WHERE a.target_key = ${targetKey} AND a.generation = (
      SELECT max(b.generation) FROM public.release_authority_cohort_assignments b
      WHERE b.target_key = a.target_key AND b.tenant_id = a.tenant_id AND b.school_id IS NOT DISTINCT FROM a.school_id)
    ORDER BY a.tenant_id, a.school_id NULLS FIRST, a.id
    LIMIT ${COHORT_ASSIGNMENT_CEILING + 1}`;
  if (rows.length > COHORT_ASSIGNMENT_CEILING) return null;
  return rows.map((r) => ({
    ...r,
    revision: Number(r.revision),
    generation: Number(r.generation),
  }));
}

/**
 * STAGED/ENABLED profiles of the target effective now; null over the live
 * ceiling. `scope_kind` comes only from bytes that verify under this boot.
 */
export async function liveManifests(
  tx: Prisma.TransactionClient,
  targetKey: string,
  now: Date,
  ctx: Pick<AdmissionContext, 'policy' | 'policy_digest'>,
): Promise<SelectableManifest[] | null> {
  const activations = await tx.release_authority_activations.findMany({
    where: { target_key: targetKey, state: { in: ['STAGED', 'ENABLED'] } },
    orderBy: { manifest_digest: 'asc' },
    take: LIVE_ACTIVATION_CEILING + 1,
  });
  if (activations.length > LIVE_ACTIVATION_CEILING) return null;
  const manifests = await tx.release_authority_manifests.findMany({
    where: {
      manifest_digest: { in: activations.map((a) => a.manifest_digest) },
      kind: 'PROFILE',
      effective_from: { lte: now },
      effective_to: { gt: now },
    },
    take: activations.length,
  });
  const byDigest = new Map(manifests.map((m) => [m.manifest_digest, m]));
  const out: SelectableManifest[] = [];
  for (const a of activations) {
    const m = byDigest.get(a.manifest_digest);
    if (
      !m ||
      !isReleaseActivationState(a.state) ||
      !m.effective_from ||
      !m.effective_to
    )
      continue;
    out.push({
      manifest_digest: m.manifest_digest,
      target_key: a.target_key,
      state: a.state,
      cohort:
        m.cohort_id !== null && m.cohort_revision !== null
          ? { cohort_id: m.cohort_id, revision: m.cohort_revision }
          : null,
      effective_from: m.effective_from,
      effective_to: m.effective_to,
      enabled_operations: m.enabled_operations,
      sequence: Number(m.sequence ?? 0n),
      policy_digest: m.policy_digest,
      artifact_manifest_digest: m.artifact_manifest_digest ?? '',
      manifest_bytes: m.manifest_bytes,
      scope_kind:
        m.policy_digest === ctx.policy_digest
          ? storedProfileStillTrusted(
              m.manifest_bytes,
              m.manifest_digest,
              ctx.policy,
            )?.scope.kind
          : undefined,
    });
  }
  return out;
}

/** Grant tuples of one served profile, by operation; null unless its bytes verify under this boot. */
export function grantsOf(
  m: SelectableManifest,
  ctx: Pick<AdmissionContext, 'policy' | 'policy_digest'>,
): Map<string, string> | null {
  if (m.policy_digest !== ctx.policy_digest) return null;
  const body = storedProfileStillTrusted(
    m.manifest_bytes,
    m.manifest_digest,
    ctx.policy,
  );
  if (!body) return null;
  return new Map(
    body.enabled_operations.map((op) => [
      op,
      canonicalJson({
        op,
        channels: [...(body.credential_channels[op] ?? [])].sort(),
        policy_limits: body.policy_limits,
        scope: body.scope,
        surface_channel: body.surface_channel,
        stream: body.stream_bounds[op] ?? null,
      }),
    ]),
  );
}

/**
 * What one exact scope is served under an assignment set (null:
 * unresolved/ambiguous), operation by operation. ADR-007 section 6: "Public/
 * pre-auth traffic is served by that cohort-free `ENABLED` `PUBLICATION`
 * baseline" and the three `PRE_PRINCIPAL` operations are "served by the
 * cohort-free `ENABLED` `PUBLICATION` baseline ... and by no other manifest".
 * So a staged cohort manifest serves only the operations its target's
 * baseline does not list and that are not one of the three; the baseline's
 * grants are served to every scope, member or not.
 */
export function authorityOf(
  assignments: readonly CohortAssignment[],
  scope: CohortMember,
  manifests: readonly SelectableManifest[],
  ctx: Pick<AdmissionContext, 'policy' | 'policy_digest'>,
  targetKey: string,
  now: Date,
): Set<string> | null {
  const cohort = resolveCohort(assignments, scope, now);
  if (cohort.kind !== 'RESOLVED') return null;
  // A missing verified scope must not turn corrupt live authority into an
  // empty baseline and classify a change against that fabricated absence.
  if (manifests.some((m) => !grantsOf(m, ctx))) return null;
  const at = (context: CohortContext) =>
    selectProfile({ target_key: targetKey, cohort: context, now }, manifests);
  const selection = at(cohort);
  if (!selection.selected)
    return selection.reason === 'NO_MATCH' ? new Set() : null;
  const served = grantsOf(selection.manifest, ctx);
  if (!served || selection.tier === 'ENABLED_BASELINE')
    return served && new Set(served.values());
  const base = at({ kind: 'RESOLVED', assignment: null });
  if (!base.selected && base.reason !== 'NO_MATCH') return null;
  const baseline = base.selected ? grantsOf(base.manifest, ctx) : new Map();
  if (!baseline) return null;
  const grants = new Set<string>(baseline.values());
  for (const [op, grant] of served)
    if (!baseline.has(op) && !PRE_PRINCIPAL_EXECUTION_IDS.includes(op))
      grants.add(grant);
  return grants;
}
