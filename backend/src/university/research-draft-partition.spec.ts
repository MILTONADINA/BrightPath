// BPB-RESEARCH-SUPERVISION FR-009 / FR-010 / US-77.5 - draft partition and lineage.
import {
  appendDraftRevision,
  evaluateDraftAccess,
  issueDraftCapability,
  type DraftObject,
  type PurposeGrant,
} from './research-draft-partition.helper';

const DIGEST = 'c'.repeat(64);
const PROJECT = 'project-1';
const COLLAB = 'collab-9';

const draft = (overrides: Partial<DraftObject> = {}): DraftObject => ({
  objectId: 'obj-1',
  projectId: PROJECT,
  version: 1,
  parentVersion: null,
  contentDigest: DIGEST,
  quarantineState: 'usable',
  classification: 'confidential',
  retentionDays: 3650,
  ...overrides,
});

const draftGrant: PurposeGrant = {
  purpose: 'draft_access',
  projectId: PROJECT,
  holderId: COLLAB,
  active: true,
};

describe('research supervision FR-009 draft objects and capabilities', () => {
  it('FR-009 issues an exact, short-lived capability only for a usable, classified draft with a ttl', () => {
    expect(issueDraftCapability(draft(), 300, 1_000)).toEqual({
      objectId: 'obj-1',
      version: 1,
      contentDigest: DIGEST,
      purpose: 'draft_access',
      expiresAt: 1_000 + 300_000,
    });
  });

  it('FR-009 issues no capability while the draft is pending a safety scan, quarantined or rejected', () => {
    for (const quarantineState of [
      'pending_scan',
      'quarantined',
      'rejected',
    ] as const) {
      expect(
        issueDraftCapability(draft({ quarantineState }), 300, 0),
      ).toBeNull();
    }
  });

  it('FR-009 refuses a capability without an explicit classification, retention or ttl (no defaults)', () => {
    expect(
      issueDraftCapability(draft({ classification: null }), 300, 0),
    ).toBeNull();
    expect(
      issueDraftCapability(draft({ retentionDays: null }), 300, 0),
    ).toBeNull();
    expect(issueDraftCapability(draft(), null, 0)).toBeNull();
  });
});

describe('research supervision FR-010 and US-77.5 purpose partition', () => {
  it('US-77.5 lets a collaborator with draft access read a usable draft', () => {
    expect(
      evaluateDraftAccess(draft(), [draftGrant], COLLAB, 'draft_access'),
    ).toEqual({ allowed: true });
  });

  it('SC-006 denies a collaborator with draft access the participant research data', () => {
    expect(
      evaluateDraftAccess(draft(), [draftGrant], COLLAB, 'participant_data'),
    ).toEqual({
      allowed: false,
      code: 'AUTHORITY_MISSING',
      pendingDecision: 'participant data access grant',
    });
  });

  it('FR-010 gives participant data only with its own participant_data grant', () => {
    const grants = [
      draftGrant,
      {
        purpose: 'participant_data' as const,
        projectId: PROJECT,
        holderId: COLLAB,
        active: true,
      },
    ];
    expect(
      evaluateDraftAccess(draft(), grants, COLLAB, 'participant_data'),
    ).toMatchObject({
      allowed: false,
      code: 'AUTHORITY_MISSING',
    });
  });

  it('FR-009 reports a draft awaiting its safety check as not usable rather than rejected', () => {
    expect(
      evaluateDraftAccess(
        draft({ quarantineState: 'pending_scan' }),
        [draftGrant],
        COLLAB,
        'draft_access',
      ),
    ).toEqual({
      allowed: false,
      code: 'DRAFT_NOT_USABLE',
      pendingDecision: null,
    });
  });
});

describe('research supervision FR-009 revision lineage', () => {
  it('FR-009 keeps every revision in lineage and refuses a revision against a superseded base', () => {
    const first = appendDraftRevision(
      [],
      draft({ version: 1, parentVersion: null }),
    );
    if (!first.ok) throw new Error('setup failed');
    const second = appendDraftRevision(
      first.lineage,
      draft({ version: 2, parentVersion: 1, objectId: 'obj-2' }),
    );
    if (!second.ok) throw new Error('setup failed');
    expect(second.lineage.map((version) => version.version)).toEqual([1, 2]);
    expect(first.lineage[0].objectId).toBe('obj-1');
    const stale = appendDraftRevision(
      second.lineage,
      draft({ version: 2, parentVersion: 1, objectId: 'obj-3' }),
    );
    expect(stale).toEqual({ ok: false, code: 'VERSION_CONFLICT' });
  });
});
