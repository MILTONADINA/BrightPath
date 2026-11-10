import { createPublicKey, verify } from 'crypto';
import {
  ReleaseKeyRegistry,
  ReleaseManifestSignature,
} from './release-manifest-schema';

export interface ReleaseTrustFinding {
  code: string;
  detail: string;
}

/**
 * Strict signature pass: every signature in the envelope must verify against
 * a registry key that is active, inside its validity window and holds the
 * quorum role. Any failing signature is a finding, so a revoked or wrong
 * signer cannot be silently ignored by an otherwise sufficient quorum.
 */
export function evaluateReleaseSignatures(
  payload: Buffer,
  signatures: ReleaseManifestSignature[],
  registry: ReleaseKeyRegistry,
  now: Date,
): { findings: ReleaseTrustFinding[]; signers: string[] } {
  const findings: ReleaseTrustFinding[] = [];
  const signers: string[] = [];
  const seen = new Set<string>();
  const nowMs = now.getTime();

  signatures.forEach((signature, index) => {
    const label = `signatures[${index}]`;
    if (seen.has(signature.key_id)) {
      findings.push({
        code: 'RELEASE.SIGNATURE.DUPLICATE_KEY',
        detail: `${label}: key repeated`,
      });
      return;
    }
    seen.add(signature.key_id);

    const entry = registry.keys.find((key) => key.key_id === signature.key_id);
    if (!entry) {
      findings.push({ code: 'RELEASE.KEY.UNKNOWN', detail: label });
      return;
    }
    if (entry.status === 'revoked') {
      findings.push({ code: 'RELEASE.KEY.REVOKED', detail: label });
      return;
    }
    if (nowMs < Date.parse(entry.not_before)) {
      findings.push({ code: 'RELEASE.KEY.NOT_YET_VALID', detail: label });
      return;
    }
    if (nowMs >= Date.parse(entry.not_after)) {
      findings.push({ code: 'RELEASE.KEY.EXPIRED', detail: label });
      return;
    }
    if (!entry.roles.includes(registry.quorum.role)) {
      findings.push({ code: 'RELEASE.KEY.ROLE_NOT_PERMITTED', detail: label });
      return;
    }

    const publicKey = createPublicKey({
      key: Buffer.from(entry.public_key, 'base64'),
      format: 'der',
      type: 'spki',
    });
    const valid = verify(
      null,
      payload,
      publicKey,
      Buffer.from(signature.signature, 'base64'),
    );
    if (!valid) {
      findings.push({ code: 'RELEASE.SIGNATURE.INVALID', detail: label });
      return;
    }
    signers.push(entry.key_id);
  });

  if (signers.length < registry.quorum.required) {
    findings.push({
      code: 'RELEASE.QUORUM.INSUFFICIENT',
      detail: `valid=${signers.length} required=${registry.quorum.required}`,
    });
  }
  return { findings, signers };
}
