import {
  artifactDigest,
  CHAIN_LINK_KINDS,
  currentArtifactBindingFromEnv,
  evaluateCompletionChain,
  evaluateCompletionIgnoringClaims,
  evaluateOperationEvidence,
  MANDATORY_EVIDENCE_KINDS,
  requiredEvidenceKinds,
  type ArtifactBinding,
  type EvidenceLink,
} from './api-provider-observability.helper';
import {
  passingTrace,
  CURRENT,
  OP,
} from './api-provider-observability.spec-helper';

describe('FR-009 evidence bound to the exact artifact', () => {
  it('FR-009 binds tree hash, catalogue digest and environment into one digest', () => {
    const d = artifactDigest(CURRENT);
    expect(d).toMatch(/^[0-9a-f]{64}$/);
    expect(artifactDigest({ ...CURRENT, environment: 'production' })).not.toBe(
      d,
    );
    expect(artifactDigest({ ...CURRENT, treeHash: 'nothex' })).toBeNull();
    expect(artifactDigest(null)).toBeNull();
  });

  it('FR-009 requires the mandatory kinds plus the kinds the requirement declares', () => {
    const links: EvidenceLink[] = [
      {
        operationId: OP,
        linkKind: 'requirement',
        declaredEvidenceKinds: ['smoke', 'concurrency', 'bogus'],
        reference: 'r',
        artifactDigest: null,
      },
    ];
    expect(requiredEvidenceKinds(links)).toEqual(
      expect.arrayContaining([
        ...MANDATORY_EVIDENCE_KINDS,
        'smoke',
        'concurrency',
      ]),
    );
    expect(requiredEvidenceKinds(links)).not.toContain('bogus');
  });

  it('FR-009 accepts a full, current evidence set', () => {
    expect(
      evaluateOperationEvidence(OP, passingTrace(), CURRENT).acceptance,
    ).toBe('accepted');
  });

  it('FR-009 reads the current binding only from complete release metadata', () => {
    expect(currentArtifactBindingFromEnv({})).toBeNull();
    expect(
      currentArtifactBindingFromEnv({
        BP_ARTIFACT_TREE_HASH: 'a',
        BP_CATALOGUE_DIGEST: 'b',
        BP_RELEASE_ENVIRONMENT: 'c',
      }),
    ).toEqual({ treeHash: 'a', catalogueDigest: 'b', environment: 'c' });
  });
});

describe('FR-010 removed authorization mutation or binding keeps acceptance incomplete', () => {
  it('FR-010 removing the authorization mutation leaves acceptance incomplete', () => {
    const links = passingTrace().filter(
      (l) => l.evidenceKind !== 'authorization_mutation',
    );
    const verdict = evaluateOperationEvidence(OP, links, CURRENT);
    expect(verdict.acceptance).toBe('incomplete');
    expect(verdict.reasons).toContain(
      'evidence_missing:authorization_mutation',
    );
  });

  it('FR-010 a stale or absent artifact binding leaves acceptance incomplete', () => {
    const other: ArtifactBinding = { ...CURRENT, treeHash: 'b'.repeat(40) };
    expect(
      evaluateOperationEvidence(OP, passingTrace(), other).acceptance,
    ).toBe('incomplete');
    const unbound = evaluateOperationEvidence(OP, passingTrace(), null);
    expect(unbound.acceptance).toBe('incomplete');
    expect(unbound.reasons).toContain('artifact_binding_missing');
  });
});

describe('FR-012 completion needs the whole outcome-to-recovery chain', () => {
  it('FR-012 a full current trace is complete', () => {
    const verdict = evaluateCompletionChain(OP, passingTrace(), CURRENT);
    expect(verdict.completion).toBe('complete');
    expect(Object.values(verdict.links)).toEqual(
      CHAIN_LINK_KINDS.map(() => 'present'),
    );
  });

  it.each(['signal', 'recovery', 'decision', 'acceptance'] as const)(
    'FR-012 deleting only the %s link refuses completion',
    (kind) => {
      const verdict = evaluateCompletionChain(
        OP,
        passingTrace().filter((l) => l.linkKind !== kind),
        CURRENT,
      );
      expect(verdict.completion).toBe('incomplete');
      expect(verdict.links[kind]).toBe('missing');
    },
  );
});

describe('FR-013 deterministic evaluator over retained links', () => {
  it('FR-013 is order-independent and ignores 200 responses, green CI and done flags', () => {
    const links = passingTrace().filter((l) => l.linkKind !== 'signal');
    const a = evaluateCompletionChain(OP, links, CURRENT);
    const b = evaluateCompletionChain(OP, [...links].reverse(), CURRENT);
    expect(b).toEqual(a);
    const claimed = evaluateCompletionIgnoringClaims(OP, links, CURRENT, {
      controllerReturned200: true,
      ciGreen: true,
      taskMarkedDone: true,
    });
    expect(claimed).toEqual(a);
    expect(claimed.completion).toBe('incomplete');
  });

  it('FR-013 ignores links of other operations', () => {
    const foreign = passingTrace().map((l) => ({
      ...l,
      operationId: 'other.op',
    }));
    expect(evaluateCompletionChain(OP, foreign, CURRENT).completion).toBe(
      'incomplete',
    );
  });
});
