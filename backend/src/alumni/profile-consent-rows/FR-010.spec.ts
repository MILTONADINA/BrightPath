/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-010. */
import {
  ALUMNUS,
  buildConsentWorld,
  ROW_NOW,
  ROW_WINDOW,
  SCHOOL,
  TENANT,
} from '../alumni-consent-fake.spec-helper';
import {
  isPurposeAuthorized,
  putPurposeGrant,
  readPurposeGrantStates,
  revokePurposeGrant,
} from '../alumni-purpose-grants.helper';
import { ALUMNI_PURPOSES } from '../../common/graph-alumni-profile-consent-policy-helper';

describe('BP-BLUEPRINT-0690-001 FR-010 purpose grants are independent, revocable and versioned', () => {
  it('BP-BLUEPRINT-0690-001 FR-010 every purpose defaults to NONE', async () => {
    const { deps, subject } = await buildConsentWorld();
    const states = await readPurposeGrantStates(deps, subject);
    expect(states.every((s) => s.state === 'NONE')).toBe(true);
  });

  it('BP-BLUEPRINT-0690-001 FR-010 revoking one of four grants leaves the other three effective', async () => {
    const { deps, subject } = await buildConsentWorld();
    expect(Array.from(ALUMNI_PURPOSES).length).toBeGreaterThan(0);
    for (const purpose of ALUMNI_PURPOSES) {
      await putPurposeGrant(deps, subject, purpose, {
        ...ROW_WINDOW,
        audience: 'STAFF',
        expected_version: 0,
        intent_id: `g-${purpose}`,
      });
    }
    await revokePurposeGrant(deps, subject, 'MENTORSHIP', {
      expected_version: 1,
      intent_id: 'rv',
    });
    for (const purpose of ALUMNI_PURPOSES) {
      expect(
        await isPurposeAuthorized(deps, subject, purpose, 'STAFF', ROW_NOW),
      ).toBe(purpose !== 'MENTORSHIP');
    }
  });

  it('BP-BLUEPRINT-0690-001 FR-010 a donation never authorizes fundraising', async () => {
    const { db, deps, subject } = await buildConsentWorld();
    db.alumni_contributions.rows.push({
      id: 'gift',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      alumni_id: ALUMNUS,
      amount: '100.00',
      currency: 'GHS',
    });
    expect(
      await isPurposeAuthorized(deps, subject, 'FUNDRAISING', 'STAFF', ROW_NOW),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0690-001 FR-010 a grant is audience bound', async () => {
    const { deps, subject } = await buildConsentWorld();
    await putPurposeGrant(deps, subject, 'RESEARCH', {
      ...ROW_WINDOW,
      audience: 'STAFF',
      expected_version: 0,
      intent_id: 'g',
    });
    expect(
      await isPurposeAuthorized(
        deps,
        subject,
        'RESEARCH',
        'SAME_SCHOOL_ALUMNI',
        ROW_NOW,
      ),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0690-001 FR-010 compare-and-set refuses a stale version and an intent replay returns the first version', async () => {
    const { db, deps, subject } = await buildConsentWorld();
    const input = {
      ...ROW_WINDOW,
      audience: 'STAFF' as const,
      expected_version: 0,
      intent_id: 'once',
    };
    const first = await putPurposeGrant(deps, subject, 'RECRUITMENT', input);
    const replay = await putPurposeGrant(deps, subject, 'RECRUITMENT', input);
    expect(replay.version).toBe(first.version);
    expect(db.alumni_purpose_grants.rows).toHaveLength(1);
    await expect(
      putPurposeGrant(deps, subject, 'RECRUITMENT', {
        ...input,
        intent_id: 'stale',
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.GRANT.VERSION_CONFLICT' });
  });

  it('BP-BLUEPRINT-0690-001 FR-010 a window that already ended is refused with ALUMNI.GRANT.EXPIRED', async () => {
    const { deps, subject } = await buildConsentWorld();
    await expect(
      putPurposeGrant(deps, subject, 'RESEARCH', {
        window_start: new Date('2020-01-01T00:00:00Z'),
        window_end: new Date('2021-01-01T00:00:00Z'),
        audience: 'STAFF',
        expected_version: 0,
        intent_id: 'old',
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.GRANT.EXPIRED' });
  });
});
