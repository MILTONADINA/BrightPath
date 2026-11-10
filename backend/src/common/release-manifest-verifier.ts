import {
  parseReleaseManifest,
  releaseManifestSigningBytes,
  ReleaseKeyRegistry,
  sha256Hex,
} from './release-manifest-schema';
import {
  evaluateReleaseSignatures,
  ReleaseTrustFinding,
} from './release-manifest-signatures';

export type { ReleaseTrustFinding } from './release-manifest-signatures';

/**
 * Pure release-manifest verifier (BP-RELEASE-TRUST-001, ADR-007 section 4).
 * No I/O: the caller supplies the pinned registry, the trusted clock, the
 * last admitted manifest and the provenance results it computed itself.
 * A manifest can never supply its own keys, quorum or provenance.
 */
export interface ReleaseManifestVerifyInput {
  /** Raw parsed JSON of the candidate envelope (body plus signatures). */
  envelope: unknown;
  /** Registry loaded from the pinned trust root, never from the manifest. */
  registry: ReleaseKeyRegistry;
  expectedEnvironment: string;
  now: Date;
  /** Last admitted manifest for this environment, or null at genesis. */
  lastAdmitted: { sequence: number; digest: string } | null;
  /** Closed operation catalogue; when omitted the catalogue check is skipped. */
  operationCatalogue?: ReadonlySet<string>;
  /** Results of ancestry and build-receipt checks made by the caller. */
  provenance: { ancestry_verified: boolean; build_receipt_verified: boolean };
}

export type ReleaseManifestVerdict =
  | {
      admitted: true;
      manifest_digest: string;
      sequence: number;
      signers: string[];
    }
  | { admitted: false; findings: ReleaseTrustFinding[] };

function lineageFindings(
  input: ReleaseManifestVerifyInput,
  sequence: number,
  predecessor: string | null,
) {
  const findings: ReleaseTrustFinding[] = [];
  const last = input.lastAdmitted;
  if (last && sequence <= last.sequence) {
    findings.push({
      code: 'RELEASE.SEQUENCE.REPLAY',
      detail: 'sequence not above last admitted',
    });
  }
  if (last ? predecessor !== last.digest : predecessor !== null) {
    findings.push({
      code: 'RELEASE.PROVENANCE.BROKEN',
      detail: 'predecessor digest mismatch',
    });
  }
  if (!input.provenance.ancestry_verified) {
    findings.push({
      code: 'RELEASE.PROVENANCE.BROKEN',
      detail: 'dev-to-main ancestry not verified',
    });
  }
  if (!input.provenance.build_receipt_verified) {
    findings.push({
      code: 'RELEASE.PROVENANCE.BROKEN',
      detail: 'build/CI receipt not verified',
    });
  }
  return findings;
}

function scopeFindings(
  input: ReleaseManifestVerifyInput,
  env: string,
  notBefore: string,
  notAfter: string,
) {
  const findings: ReleaseTrustFinding[] = [];
  if (env !== input.expectedEnvironment) {
    findings.push({
      code: 'RELEASE.ENVIRONMENT.MISMATCH',
      detail: 'manifest environment differs',
    });
  }
  const nowMs = input.now.getTime();
  if (nowMs < Date.parse(notBefore)) {
    findings.push({
      code: 'RELEASE.WINDOW.NOT_YET_VALID',
      detail: 'before manifest window',
    });
  }
  if (nowMs >= Date.parse(notAfter)) {
    findings.push({
      code: 'RELEASE.WINDOW.EXPIRED',
      detail: 'manifest window ended',
    });
  }
  return findings;
}

function operationFindings(
  input: ReleaseManifestVerifyInput,
  operations: string[],
) {
  const findings: ReleaseTrustFinding[] = [];
  const seen = new Set<string>();
  operations.forEach((operation, index) => {
    if (seen.has(operation)) {
      findings.push({
        code: 'RELEASE.OPERATION.DUPLICATE',
        detail: `operations[${index}]`,
      });
    }
    seen.add(operation);
    if (input.operationCatalogue && !input.operationCatalogue.has(operation)) {
      findings.push({
        code: 'RELEASE.OPERATION.UNCATALOGUED',
        detail: `operations[${index}]`,
      });
    }
  });
  return findings;
}

export function verifyReleaseManifest(
  input: ReleaseManifestVerifyInput,
): ReleaseManifestVerdict {
  const parsed = parseReleaseManifest(input.envelope);
  if (!parsed.ok) {
    return {
      admitted: false,
      findings: [
        { code: 'RELEASE.MANIFEST.SCHEMA_INVALID', detail: parsed.reason },
      ],
    };
  }
  const { signatures, ...body } = parsed.value;
  const payload = releaseManifestSigningBytes(body);
  const digest = sha256Hex(payload);

  const signature = evaluateReleaseSignatures(
    payload,
    signatures,
    input.registry,
    input.now,
  );
  const findings = [
    ...signature.findings,
    ...lineageFindings(input, body.sequence, body.predecessor_digest),
    ...scopeFindings(input, body.environment, body.not_before, body.not_after),
    ...operationFindings(input, body.operations),
  ];
  if (findings.length > 0) return { admitted: false, findings };
  return {
    admitted: true,
    manifest_digest: digest,
    sequence: body.sequence,
    signers: signature.signers,
  };
}
