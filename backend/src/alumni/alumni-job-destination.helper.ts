import { Prisma } from '@prisma/client';
import { assertSafeFetchUrl } from '../common/ssrf-guard';
import {
  destinationShape,
  type DestinationRefusal,
  type DestinationShape,
} from '../common/graph-alumni-jobs-community-policy-helper';
import {
  emitAlumniSignal,
  type AlumniJobsCommunityPorts,
} from './alumni-jobs-community.ports';

/**
 * FR-003 destination validation: https only, no credentials, school host
 * allow/deny policy (LB-07; none configured refuses) and the shared SSRF guard
 * (no private, loopback, link-local or metadata address). Runs on create,
 * before approval and again at every hand-off (edge case: redirect swap or a
 * compromised poster editing the destination).
 */
export type DestinationVerdict =
  | { ok: true; value: DestinationShape }
  | { ok: false; reason: DestinationRefusal | 'ssrf_blocked' };

export async function checkJobDestination(
  ports: AlumniJobsCommunityPorts,
  tenantId: string,
  organizationId: string,
  rawUrl: string,
): Promise<DestinationVerdict> {
  const policy = await ports.destinationHostPolicy(tenantId, organizationId);
  const shape = destinationShape(rawUrl, policy);
  if (!shape.ok) {
    emitAlumniSignal('job_destination_denied', tenantId);
    return shape;
  }
  try {
    await assertSafeFetchUrl(shape.value.normalized_url);
  } catch {
    emitAlumniSignal('job_destination_denied', tenantId);
    return { ok: false, reason: 'ssrf_blocked' };
  }
  return shape;
}

/** Append-only validation evidence row (spec JobDestinationValidation). */
export async function recordDestinationValidation(
  tx: Prisma.TransactionClient,
  scope: { tenantId: string; organizationId: string; userId: string },
  rawUrl: string,
  verdict: DestinationVerdict,
  now: Date,
) {
  let host = '';
  try {
    host = new URL(rawUrl).hostname.toLowerCase();
  } catch {
    host = '';
  }
  return tx.alumni_job_destination_validations.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      normalized_url: verdict.ok
        ? verdict.value.normalized_url
        : rawUrl.slice(0, 2048),
      scheme: verdict.ok ? 'https' : rawUrl.split(':')[0].slice(0, 20),
      host: host.slice(0, 255),
      result: verdict.ok ? 'VALID' : 'DENIED',
      reason: verdict.ok ? null : verdict.reason,
      validator_user_id: scope.userId,
      validated_at: now,
    },
    select: { id: true, result: true },
  });
}
