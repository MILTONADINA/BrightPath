/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-015. */
import {
  ALUMNUS,
  buildConsentWorld,
  ROW_NOW,
  ROW_WINDOW,
  SCHOOL,
  TENANT,
} from '../alumni-consent-fake.spec-helper';
import {
  filterAuthorizedAlumni,
  putPurposeGrant,
  revokePurposeGrant,
} from '../alumni-purpose-grants.helper';
import { revokeFieldVisibility } from '../alumni-field-visibility.helper';
import { transitionDirectory } from '../alumni-directory-state.helper';

const grant = (intent: string) => ({
  ...ROW_WINDOW,
  audience: 'STAFF' as const,
  expected_version: 0,
  intent_id: intent,
});

describe('BP-BLUEPRINT-0690-001 FR-015 a withdrawal emits one durable event and denies dependent access', () => {
  it('BP-BLUEPRINT-0690-001 FR-015 revoking a purpose grant writes one withdrawal event without values', async () => {
    const { db, deps, subject } = await buildConsentWorld();
    await putPurposeGrant(deps, subject, 'FUNDRAISING', grant('g'));
    expect(db.alumni_grant_withdrawal_events.rows).toHaveLength(0);
    await revokePurposeGrant(deps, subject, 'FUNDRAISING', {
      expected_version: 1,
      intent_id: 'rv',
    });
    expect(db.alumni_grant_withdrawal_events.rows).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        alumni_id: ALUMNUS,
        grant_table: 'PURPOSE',
        purpose: 'FUNDRAISING',
        field: null,
        grant_version: 2,
        cause: 'REVOKED',
        actor_kind: 'SUBJECT',
        withdrawn_at: ROW_NOW,
      }),
    ]);
    expect(
      await filterAuthorizedAlumni(
        deps,
        { tenantId: TENANT, organizationId: SCHOOL },
        [ALUMNUS],
        'FUNDRAISING',
        'STAFF',
        ROW_NOW,
      ),
    ).toEqual([]);
  });

  it('BP-BLUEPRINT-0690-001 FR-015 revoking nothing emits nothing', async () => {
    const { db, deps, subject } = await buildConsentWorld();
    await revokePurposeGrant(deps, subject, 'RESEARCH', {
      expected_version: 0,
      intent_id: 'rv',
    });
    expect(db.alumni_grant_withdrawal_events.rows).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0690-001 FR-015 revoking a field grant emits a FIELD_VISIBILITY event', async () => {
    const { db, deps, subject, grantField } = await buildConsentWorld();
    await grantField('CITY');
    await revokeFieldVisibility(deps, subject, 'CITY', {
      purpose: 'DIRECTORY',
      audience: 'STAFF',
      expected_version: 1,
      intent_id: 'rv',
    });
    expect(db.alumni_grant_withdrawal_events.rows[0]).toMatchObject({
      grant_table: 'FIELD_VISIBILITY',
      field: 'CITY',
      purpose: 'DIRECTORY',
    });
  });

  it('BP-BLUEPRINT-0690-001 FR-015 withdrawing the directory profile emits a DIRECTORY_WITHDRAWN event', async () => {
    const { db, deps, subject } = await buildConsentWorld();
    await transitionDirectory(deps, subject, 'PUBLISHED', {
      intent_id: 'p',
      expected_version: 0,
      expected_grant_version: 0,
      grant: { audience: 'SAME_SCHOOL_ALUMNI', ...ROW_WINDOW },
    });
    await transitionDirectory(deps, subject, 'WITHDRAWN', {
      intent_id: 'w',
      expected_version: 1,
    });
    expect(db.alumni_grant_withdrawal_events.rows).toEqual([
      expect.objectContaining({
        purpose: 'DIRECTORY',
        cause: 'DIRECTORY_WITHDRAWN',
      }),
    ]);
  });

  it('BP-BLUEPRINT-0690-001 FR-015 an expired window denies new dispatch at evaluation time', async () => {
    const { deps, subject } = await buildConsentWorld();
    await putPurposeGrant(deps, subject, 'MENTORSHIP', grant('g'));
    const scope = { tenantId: TENANT, organizationId: SCHOOL };
    expect(
      await filterAuthorizedAlumni(
        deps,
        scope,
        [ALUMNUS],
        'MENTORSHIP',
        'STAFF',
        ROW_NOW,
      ),
    ).toEqual([ALUMNUS]);
    expect(
      await filterAuthorizedAlumni(
        deps,
        scope,
        [ALUMNUS],
        'MENTORSHIP',
        'STAFF',
        new Date('2028-01-01T00:00:00Z'),
      ),
    ).toEqual([]);
  });
});
