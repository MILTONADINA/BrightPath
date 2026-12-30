import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { BootInstallationCandidate } from './boot-installation-receipt.helper';
import {
  validateBootstrapInput,
  type BootBootstrapInput,
} from './boot-runtime-inputs.helper';
import {
  auditAdmission,
  insertManifest,
  revokedKeyRefusal,
} from './release-authority-admission-write.helper';

export class BootBaselineRefused extends Error {}

/** Amendment 4 §8. Called ONLY inside the boot recorder's serializable transaction. */
export async function installBootBaseline(
  tx: Prisma.TransactionClient,
  candidate: BootInstallationCandidate,
  input: BootBootstrapInput,
  replay: boolean,
): Promise<void> {
  const target = candidate.target_key;
  const prior = await tx.release_authority_audit.findFirst({
    where: { target_key: target, to_state: 'ENABLED' },
  });
  if (prior) {
    // CTO continuation answer 3: a new policy never replaces or restarts a
    // baseline. A different pin is informational, not an installation error.
    if (prior.manifest_digest !== input.baseline_digest) {
      const details = {
        target_key: target,
        bootstrap_baseline_digest: input.baseline_digest,
      };
      const noted = await tx.control_plane_audit_facts.findFirst({
        where: {
          action: 'BOOTSTRAP_BASELINE_NOT_APPLIED',
          details: { equals: details },
        },
      });
      if (!noted)
        await tx.control_plane_audit_facts.create({
          data: {
            action: 'BOOTSTRAP_BASELINE_NOT_APPLIED',
            resource_type: 'RELEASE_AUTHORITY',
            outcome_code: 'TARGET_ALREADY_BOOTSTRAPPED',
            details,
          },
        });
    }
    return; // Never inspect or change the activation: a stopped baseline stays stopped.
  }
  // An existing boot installation is not an empty target, even without a baseline.
  if (replay) throw new BootBaselineRefused('BOOT_BASELINE_TARGET_NOT_EMPTY');
  const anyManifest = await tx.release_authority_manifests.findFirst({
    where: { target_key: target },
  });
  const fence = await tx.release_authority_fences.findUnique({
    where: { target_key: target },
  });
  if (anyManifest || fence)
    throw new BootBaselineRefused('BOOT_BASELINE_TARGET_NOT_EMPTY');
  // Refusing default for an unclassified legacy population: only measured zero
  // accounts qualifies. Never guess which status/flag means "restricted" (D10-9).
  const census = await tx.$queryRaw<{ present: boolean }[]>`
    SELECT EXISTS (SELECT 1 FROM auth.users) OR EXISTS (SELECT 1 FROM public.profiles) AS present`;
  if (census.length !== 1 || census[0].present !== false)
    throw new BootBaselineRefused('NOT_ENABLED');
  const clock = await tx.$queryRaw<{ now: Date }[]>`SELECT now() AS now`;
  const now = clock[0]?.now;
  if (!(now instanceof Date))
    throw new BootBaselineRefused('BOOT_BASELINE_CLOCK_UNAVAILABLE');
  const { artifact, baseline } = (() => {
    try {
      return validateBootstrapInput(input, now);
    } catch (error) {
      throw new BootBaselineRefused(
        error instanceof Error ? error.message : 'NOT_ENABLED',
      );
    }
  })();
  for (const receipt of [artifact.receipt, baseline.receipt]) {
    const revoked = await revokedKeyRefusal(tx, target, receipt);
    if (revoked) throw new BootBaselineRefused('BOOT_BASELINE_KEY_REVOKED');
  }
  await tx.release_authority_fences.create({
    data: { target_key: target, generation: 0n, last_transition_at: now },
  });
  await insertManifest(tx, target, input.artifact_bytes, artifact, null);
  await auditAdmission(
    tx,
    target,
    artifact.receipt,
    'ADMIT_ARTIFACT',
    'ADMITTED',
    0n,
    {
      intent_id: `bootstrap-artifact-${randomUUID()}`,
      request_id: candidate.idempotency_key,
      actor_ref: 'signed-boot-installation',
    },
  );
  await insertManifest(
    tx,
    target,
    input.baseline_bytes,
    baseline,
    baseline.body,
  );
  await tx.release_authority_fences.update({
    where: { target_key: target },
    data: {
      generation: 1n,
      max_enabled_sequence: BigInt(baseline.body.sequence),
      last_transition_at: now,
    },
  });
  const audit = await tx.release_authority_audit.create({
    data: {
      target_key: target,
      manifest_digest: input.baseline_digest,
      action: 'BOOTSTRAP_BASELINE',
      from_state: null,
      to_state: 'ENABLED',
      intent_id: `bootstrap-baseline-${randomUUID()}`,
      idempotency_key: candidate.idempotency_key,
      request_id: candidate.idempotency_key,
      effect_id: randomUUID(),
      generation: 1n,
      actor_ref: 'signed-boot-installation',
      request_digest: candidate.boot_policy_digest,
      owner_receipt_digest: candidate.receipt_digest,
    },
  });
  await tx.release_authority_activations.create({
    data: {
      manifest_digest: input.baseline_digest,
      target_key: target,
      cohort_id: null,
      state: 'ENABLED',
      row_version: 1,
      last_audit_id: audit.id,
      updated_at: now,
    },
  });
}
