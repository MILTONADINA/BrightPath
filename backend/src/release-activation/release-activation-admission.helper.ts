import type { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityVerifier } from './release-activation-ports';

/**
 * Read-only resolution of the executable catalogue-operation set of one
 * release profile. ReleaseAdmissionGuard does NOT consume this yet (it stays
 * fail-closed); it is the helper a future accepted ADR-007 enforcer can call.
 *
 * Fail closed: the set is empty unless exactly one activation is ENABLED AND
 * its authority verifies NOW (missing, expired, invalidly signed, revoked or
 * rolled-back authority exposes no executable operation). Any error yields the
 * empty set, never a partial one.
 */
export async function resolveExecutableReleaseOperations(
  prisma: PrismaService,
  verifier: ReleaseAuthorityVerifier,
  profileId: string,
  now: Date = new Date(),
): Promise<string[]> {
  try {
    const enabled = await prisma.release_activations.findMany({
      where: { profile_id: profileId, state: 'ENABLED' },
      select: { manifest_digest: true, receipt_id: true },
      take: 2,
    });
    if (enabled.length !== 1) return [];
    const [active] = enabled;
    const verdict = await verifier.verify({
      profileId,
      manifestDigest: active.manifest_digest,
      fromState: 'ENABLED',
      toState: 'ENABLED',
      receiptRef: active.receipt_id,
      actorId: 'release-admission',
    });
    if (!verdict.ok) return [];
    if (
      verdict.manifestExpiresAt !== null &&
      verdict.manifestExpiresAt.getTime() <= now.getTime()
    ) {
      return [];
    }
    if (verdict.signers.length === 0) return [];
    return [...new Set(verdict.operations)].sort();
  } catch {
    return [];
  }
}
