import {
  resolvePartitionAccess,
  type PurposeGrant,
} from './conduct-partition-grant.policy';
import {
  appendCustodyEvent,
  assertEvidenceDisclosable,
  verifyCustodyChain,
  type CustodyEvent,
} from './conduct-evidence-custody.policy';
import { ConductGateError } from './conduct-errors';

/** Returns the ConductGateError code thrown by fn, or undefined if none. */
function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof ConductGateError ? error.code : undefined;
  }
  return undefined;
}

const AT = new Date('2026-11-10T00:00:00Z');
const base = {
  principalId: 'admin-1',
  tenantId: 'tenant-A',
  organizationId: 'school-A',
};

/**
 * FR-008 / US-60.3 — a school-admin, group-root or guardian role does not gain
 * universal access; only granted partitions are returned.
 */
describe('FR-008 US-60.3 purpose partitions: roles do not grant access', () => {
  it('returns no protected partition to a school admin without purpose grants', () => {
    const decision = resolvePartitionAccess({
      ...base,
      requested: ['allegation', 'witness', 'safeguarding', 'appeal'],
      grants: [],
      at: AT,
    });

    expect(decision.granted).toEqual([]);
    expect(decision.denied).toEqual([
      'allegation',
      'witness',
      'safeguarding',
      'appeal',
    ]);
  });

  it('returns only the exact current grants for the same principal, tenant and school', () => {
    const grants: PurposeGrant[] = [
      { ...base, partition: 'allegation', expiresAt: null },
      // Same partition, another school: must not count.
      {
        ...base,
        organizationId: 'school-B',
        partition: 'witness',
        expiresAt: null,
      },
      // Expired: must not count.
      { ...base, partition: 'safeguarding', expiresAt: '2026-10-01T00:00:00Z' },
    ];

    const decision = resolvePartitionAccess({
      ...base,
      requested: ['allegation', 'witness', 'safeguarding'],
      grants,
      at: AT,
    });

    expect(decision.granted).toEqual(['allegation']);
    expect(decision.denied).toEqual(['witness', 'safeguarding']);
  });

  it('denies a grant held by a different principal in the same school', () => {
    const decision = resolvePartitionAccess({
      ...base,
      requested: ['appeal'],
      grants: [
        { ...base, principalId: 'other', partition: 'appeal', expiresAt: null },
      ],
      at: AT,
    });
    expect(decision.granted).toEqual([]);
  });
});

/**
 * FR-005 / US-60.3 — witness statements need their own purpose; a tampered,
 * quarantined or broken custody chain denies or flags disclosure, and correction
 * preserves the lawful original.
 */
describe('FR-005 US-60.3 witness and evidence need their own purpose and custody', () => {
  const ingest = (): CustodyEvent[] =>
    appendCustodyEvent([], {
      kind: 'ingested',
      objectDigest: 'd1',
      custodianId: 'custodian-1',
    });

  it('denies witness material through general incident access', () => {
    expect(
      codeOf(() =>
        assertEvidenceDisclosable({
          purposeGranted: false,
          chain: ingest(),
          presentedDigest: 'd1',
        }),
      ),
    ).toBe('PURPOSE_NOT_GRANTED');
  });

  it('discloses intact evidence to a granted purpose', () => {
    expect(() =>
      assertEvidenceDisclosable({
        purposeGranted: true,
        chain: ingest(),
        presentedDigest: 'd1',
      }),
    ).not.toThrow();
  });

  it('detects a tampered object by its digest and refuses disclosure', () => {
    expect(
      codeOf(() =>
        assertEvidenceDisclosable({
          purposeGranted: true,
          chain: ingest(),
          presentedDigest: 'd-tampered',
        }),
      ),
    ).toBe('CUSTODY_BROKEN');
  });

  it('detects a broken custody chain (an edited event) and refuses disclosure', () => {
    const chain = ingest();
    const edited = [{ ...chain[0], objectDigest: 'd-edited' }];

    expect(verifyCustodyChain(edited).ok).toBe(false);
    expect(
      codeOf(() =>
        assertEvidenceDisclosable({
          purposeGranted: true,
          chain: edited,
          presentedDigest: 'd-edited',
        }),
      ),
    ).toBe('CUSTODY_BROKEN');
  });

  it('refuses disclosure of a quarantined object', () => {
    const chain = appendCustodyEvent(ingest(), {
      kind: 'quarantined',
      objectDigest: 'd1',
      custodianId: 'custodian-1',
    });
    expect(
      codeOf(() =>
        assertEvidenceDisclosable({
          purposeGranted: true,
          chain,
          presentedDigest: 'd1',
        }),
      ),
    ).toBe('DISCLOSURE_DENIED');
  });

  it('preserves the lawful original on correction by appending, not overwriting', () => {
    const original = ingest();
    const corrected = appendCustodyEvent(original, {
      kind: 'correction_appended',
      objectDigest: 'd2',
      custodianId: 'custodian-2',
    });

    expect(corrected.slice(0, 1)).toEqual(original);
    expect(corrected).toHaveLength(2);
    expect(verifyCustodyChain(corrected).ok).toBe(true);
  });
});
