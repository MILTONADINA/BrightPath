import { Injectable } from '@nestjs/common';

/**
 * Independent provenance check (feature 08 FR-005, BP-BLUEPRINT-0025-R01-AC-001,
 * INV-VERIFY-050): protected-branch ancestry (dev -> main merge commit and the
 * main -> dev reconciliation) and the build/CI receipt are verified as inputs,
 * never asserted by the manifest signer. No verified source exists yet, so the
 * default answers "not verified" and every admission fails PROVENANCE_BROKEN.
 */
export const RELEASE_PROVENANCE_VERIFIER = Symbol(
  'RELEASE_PROVENANCE_VERIFIER',
);

export interface ReleaseProvenanceVerifier {
  verified(commitSha: string, ciRunRef: string): Promise<boolean>;
}

@Injectable()
export class UnverifiedReleaseProvenance implements ReleaseProvenanceVerifier {
  verified(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
