import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  REVIEWED_PROFILE_CLAIMS_ARTIFACT,
  parseProfileClaimsArtifact,
  withoutEvidencedClaims,
} from './profile-claims-artifact';
import { findUnsupportedClaims, type ClaimMatch } from './public-claims';

/**
 * US-08.1 independent test (feature 08, BP-BLUEPRINT-0022-AC-001,
 * INV-TRUTH-028): marketing and pricing claims are compared with the reviewed
 * build-time profile-claims artifact; a claim without an EVIDENCED cell stays
 * flagged, and with no artifact every availability claim is unsupported.
 */
const artifact = {
  schema_version: 1,
  profile_key: 'first-school-portal-v1',
  profile_version: 2,
  reviewed_by: 'marketing-lead',
  reviewed_at: '2026-11-12T00:00:00Z',
  cells: [
    { dimension: 'country', subject: 'KE', label: 'Kenya', status: 'EVIDENCED' },
    { dimension: 'country', subject: 'GH', label: 'Ghana', status: 'UNAVAILABLE' },
    { dimension: 'provider', subject: 'mpesa', label: 'M-Pesa', status: 'UNAVAILABLE' },
  ],
};

const claims: ClaimMatch[] = [
  { claimClass: 'country', match: 'Kenya' },
  { claimClass: 'country', match: 'Ghana' },
  { claimClass: 'provider', match: 'M-Pesa' },
  { claimClass: 'price', match: 'KES 500' },
];

describe('US-08.1 reach claims on marketing and pricing text', () => {
  it('ships no reviewed artifact yet, so the default is deny', () => {
    assert.equal(REVIEWED_PROFILE_CLAIMS_ARTIFACT, null);
    assert.equal(parseProfileClaimsArtifact(REVIEWED_PROFILE_CLAIMS_ARTIFACT), null);
  });

  it('with no artifact every detected availability claim stays unsupported', () => {
    assert.deepEqual(withoutEvidencedClaims(claims, null), claims);
    const found = findUnsupportedClaims('Now serving schools in Kenya.');
    assert.ok(found.some((c) => c.claimClass === 'country' && c.match === 'Kenya'));
  });

  it('only an EVIDENCED cell supports a claim; unavailable cells and other classes stay flagged', () => {
    assert.deepEqual(withoutEvidencedClaims(claims, artifact), [
      { claimClass: 'country', match: 'Ghana' },
      { claimClass: 'provider', match: 'M-Pesa' },
      { claimClass: 'price', match: 'KES 500' },
    ]);
  });

  it('does not let a demonym or alias borrow the evidenced country cell', () => {
    assert.deepEqual(
      withoutEvidencedClaims([{ claimClass: 'country', match: 'Kenyan' }], artifact),
      [{ claimClass: 'country', match: 'Kenyan' }],
    );
  });

  it('treats a malformed artifact exactly like a missing one', () => {
    const forged = { ...artifact, cells: [{ ...artifact.cells[0], status: 'COMING_SOON' }] };
    assert.equal(parseProfileClaimsArtifact(forged), null);
    assert.deepEqual(withoutEvidencedClaims(claims, forged), claims);
    assert.equal(parseProfileClaimsArtifact({ ...artifact, schema_version: 2 }), null);
    assert.equal(parseProfileClaimsArtifact({ ...artifact, reviewed_at: 'yesterday' }), null);
    assert.equal(parseProfileClaimsArtifact([artifact]), null);
  });
});
