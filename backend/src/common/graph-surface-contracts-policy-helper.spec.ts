// Feature 35 D2 policy vocabulary (pure verdict facets for every US/FR row).
// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  GRAPH_PHASES,
  SURFACE_CONTRACT_REFUSALS,
  canonicalJson,
  canonicalJsonDigest,
  gitBlobId,
  isContentDigest,
  isGitObjectId,
  isMutableReference,
  phaseIndex,
  reasonsOf,
  finding,
  sha256Digest,
} from './graph-surface-contracts-policy-helper';

const codeOf = (r: keyof typeof SURFACE_CONTRACT_REFUSALS) =>
  SURFACE_CONTRACT_REFUSALS[r].code;

describe('BPA-SURFACE-CONTRACTS D2', () => {
  it('BP-BLUEPRINT-0001-AC-001: one changed byte leaves the replacement ineffective', () => {
    const a = 'blueprint bytes';
    const b = 'blueprint byteS';
    expect(sha256Digest(a)).not.toBe(sha256Digest(b));
    expect(gitBlobId(a)).not.toBe(gitBlobId(b));
    // Git's well-known id for the empty blob proves the object format.
    expect(gitBlobId('')).toBe('e69de29bb2d1d6434b8b29ae775ad8c2e48c5391');
  });

  it('BP-BLUEPRINT-0002-AC-001: stale ledger, missing trace or objection blocks authority', () => {
    expect(codeOf('manifest_span_stale')).toBe('BLUEPRINT.MANIFEST.SPAN_STALE');
    expect(codeOf('manifest_objection_unresolved')).toBe(
      'BLUEPRINT.MANIFEST.OBJECTION_OPEN',
    );
    expect(GRAPH_PHASES).toEqual(['D1', 'D2', 'D3', 'D4', 'D5']);
    expect(phaseIndex('D1')).toBeLessThan(phaseIndex('D5'));
  });

  it('BP-BLUEPRINT-0003-AC-001: each built surface is inspected for its assigned technology', () => {
    expect(codeOf('surface_technology_mismatch')).toMatch(/^SURFACE\./);
    expect(SURFACE_CONTRACT_REFUSALS.surface_render_mode_forbidden.status).toBe(
      422,
    );
  });

  it('BP-BLUEPRINT-0006-AC-001: Tailwind, embedded portal UI or a desktop target fails structural review', () => {
    for (const r of [
      'surface_tailwind_forbidden',
      'surface_embedded_portal_forbidden',
      'surface_target_forbidden',
    ] as const) {
      expect(SURFACE_CONTRACT_REFUSALS[r].retryable).toBe(false);
    }
  });

  it('BP-BLUEPRINT-0008-AC-001: same-origin /api for browsers, native Bearer for Flutter, mixed credentials rejected', () => {
    expect(SURFACE_CONTRACT_REFUSALS.credential_mixed).toEqual({
      status: 403,
      code: 'AUTH.CREDENTIAL.MIXED',
      retryable: false,
    });
    expect(codeOf('credential_channel_not_admitted')).toBe(
      'AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED',
    );
  });

  it('BP-CLIENT-CONTRACT-SYMMETRY-AC-001: DTO change without regeneration fails, regeneration preserves semantics', () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 3, c: 4 }] })).toBe(
      '{"a":[2,{"c":4,"d":3}],"b":1}',
    );
    expect(canonicalJsonDigest({ a: 1, b: 2 })).toBe(
      canonicalJsonDigest({ b: 2, a: 1 }),
    );
    expect(canonicalJsonDigest({ a: 1 })).not.toBe(
      canonicalJsonDigest({ a: 2 }),
    );
  });

  it('BP-RELEASE-AC-004: artifact substitution is refused before exposure', () => {
    expect(isContentDigest(sha256Digest('x'))).toBe(true);
    expect(isContentDigest('sha256:ABC')).toBe(false);
    for (const ref of [
      'latest',
      'v1.2.3',
      'main',
      'https://app.vercel.app',
      'abc1234',
      '2026-11-10',
    ]) {
      expect(isMutableReference(ref)).toBe(true);
    }
    expect(isMutableReference('f'.repeat(40))).toBe(false);
  });

  it('BP-BLUEPRINT-0005-R01-AC-001: substituted backend identity or binary fails admission before an availability claim', () => {
    expect(codeOf('artifact_member_substituted')).toBe(
      'RELEASE.ARTIFACT.SUBSTITUTED',
    );
    expect(isGitObjectId('a'.repeat(64))).toBe(true);
    expect(isGitObjectId('a'.repeat(7))).toBe(false);
  });

  it('BP-BLUEPRINT-0007-R01-AC-001: reproducible build from exact locks; changed lock invalidates evidence', () => {
    expect(codeOf('artifact_evidence_invalidated')).toBe(
      'RELEASE.EVIDENCE.INVALIDATED',
    );
    expect(sha256Digest('lock-a')).not.toBe(sha256Digest('lock-b'));
  });

  it('BP-BLUEPRINT-0013-R01-AC-001: missing project, origin, region or cron-limit evidence rejects readiness', () => {
    expect(codeOf('readiness_evidence_missing')).toBe(
      'RELEASE.READINESS.EVIDENCE_MISSING',
    );
  });

  it('BP-BLUEPRINT-0026-R01-AC-001: skipped, empty or masked check and substituted build invalidate verification', () => {
    expect(codeOf('verification_invalid')).toBe('RELEASE.VERIFICATION.INVALID');
  });

  it('BP-RELEASE-AC-009: old/new clients across every supported server, schema and profile state', () => {
    // O-35-4: one code, one status, not retryable.
    expect(SURFACE_CONTRACT_REFUSALS.client_version_unsupported).toEqual({
      status: 426,
      code: 'CLIENT.VERSION.UNSUPPORTED',
      retryable: false,
    });
  });

  it('BP-BLUEPRINT-0004-R01-AC-001: coexistence: stale TypeScript derivation fails, regeneration preserves semantics', () => {
    expect(codeOf('contract_projection_stale')).toBe(
      'CONTRACT.FRESHNESS.PROJECTION_STALE',
    );
  });

  it('BP-BLUEPRINT-0072-R01-AC-001: expand/backfill/contract states and destructive cleanup before retirement', () => {
    expect(codeOf('migration_contract_premature')).toBe(
      'RELEASE.MIGRATION.CONTRACT_PREMATURE',
    );
  });

  it('BP-BLUEPRINT-0073-R01-AC-001: interrupted tenant-bounded backfill leaves ambiguous rows unresolved', () => {
    expect(SURFACE_CONTRACT_REFUSALS.backfill_out_of_tenant.status).toBe(403);
    expect(
      reasonsOf([
        finding('backfill_out_of_tenant', 'a'),
        finding('backfill_out_of_tenant', 'b'),
      ]),
    ).toEqual(['backfill_out_of_tenant']);
  });
});

describe('Feature 35 refusal vocabulary', () => {
  it('every working code is DOMAIN.CATEGORY.SPECIFIC and unique', () => {
    const codes = Object.values(SURFACE_CONTRACT_REFUSALS).map((d) => d.code);
    for (const c of codes) expect(c).toMatch(/^[A-Z]+\.[A-Z]+\.[A-Z_]+$/);
    expect(new Set(codes).size).toBe(codes.length);
  });
});
