import {
  ALUMNUS,
  makeFakePrisma,
  OTHER_SCHOOL,
  SCHOOL,
  seedAlumnus,
  TENANT,
  USER,
} from './alumni-consent-fake.spec-helper';
import {
  resolveStaffCtx,
  resolveSubjectCtx,
  UNCONFIGURED_ALUMNI_CONSENT_PORTS,
} from './alumni-consent-context.helper';
import {
  filterAuthorizedAlumni,
  isPurposeAuthorized,
  putPurposeGrant,
  readPurposeGrantStates,
  revokePurposeGrant,
} from './alumni-purpose-grants.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const LATER = new Date('2027-11-10T12:00:00Z');
const WINDOW = {
  audience: 'STAFF' as const,
  window_start: new Date('2026-11-01T00:00:00Z'),
  window_end: new Date('2027-06-01T00:00:00Z'),
};

async function setup() {
  const db = makeFakePrisma();
  const deps = seedAlumnus(db, NOW);
  const ctx = await resolveSubjectCtx(deps, TENANT, USER);
  return { db, deps, ctx };
}

describe('FR-010 / US-50.4 independent purpose grants', () => {
  it('FR-010 grants default to none for every purpose', async () => {
    const { deps, ctx } = await setup();
    const states = await readPurposeGrantStates(deps, ctx);
    expect(states.map((s) => s.state)).toEqual([
      'NONE',
      'NONE',
      'NONE',
      'NONE',
      'NONE',
    ]);
  });

  it('FR-010 four grants are independent: revoking one leaves the others granted', async () => {
    const { deps, ctx } = await setup();
    for (const purpose of [
      'MENTORSHIP',
      'RECRUITMENT',
      'RESEARCH',
      'FUNDRAISING',
    ] as const) {
      await putPurposeGrant(deps, ctx, purpose, {
        ...WINDOW,
        expected_version: 0,
        intent_id: `grant-${purpose}`,
      });
    }
    await revokePurposeGrant(deps, ctx, 'MENTORSHIP', {
      expected_version: 1,
      intent_id: 'revoke-mentorship',
    });
    const states = Object.fromEntries(
      (await readPurposeGrantStates(deps, ctx)).map((s) => [
        s.purpose,
        s.state,
      ]),
    );
    expect(states).toMatchObject({
      MENTORSHIP: 'WITHDRAWN',
      RECRUITMENT: 'GRANTED',
      RESEARCH: 'GRANTED',
      FUNDRAISING: 'GRANTED',
      DIRECTORY: 'NONE',
    });
  });

  it('US-50.4 a donation grants no solicitation and another grant never restores a revoked one', async () => {
    const { db, deps, ctx } = await setup();
    db.alumni_contributions.rows.push({
      id: 'donation-1',
      tenant_id: TENANT,
      alumni_id: ALUMNUS,
      amount: '100.00',
    });
    const at = NOW;
    expect(
      await isPurposeAuthorized(deps, ctx, 'FUNDRAISING', 'STAFF', at),
    ).toBe(false);
    await putPurposeGrant(deps, ctx, 'RESEARCH', {
      ...WINDOW,
      expected_version: 0,
      intent_id: 'research',
    });
    await putPurposeGrant(deps, ctx, 'FUNDRAISING', {
      ...WINDOW,
      expected_version: 0,
      intent_id: 'fund',
    });
    await revokePurposeGrant(deps, ctx, 'FUNDRAISING', {
      expected_version: 1,
      intent_id: 'fund-revoke',
    });
    expect(
      await isPurposeAuthorized(deps, ctx, 'FUNDRAISING', 'STAFF', at),
    ).toBe(false);
    expect(await isPurposeAuthorized(deps, ctx, 'RESEARCH', 'STAFF', at)).toBe(
      true,
    );
    expect(
      await filterAuthorizedAlumni(
        deps,
        { tenantId: TENANT, organizationId: SCHOOL },
        [ALUMNUS],
        'FUNDRAISING',
        'STAFF',
        at,
      ),
    ).toEqual([]);
  });

  it('FR-015 an expired window denies new access at evaluation time', async () => {
    const { deps, ctx } = await setup();
    await putPurposeGrant(deps, ctx, 'MENTORSHIP', {
      ...WINDOW,
      expected_version: 0,
      intent_id: 'm',
    });
    expect(
      await isPurposeAuthorized(deps, ctx, 'MENTORSHIP', 'STAFF', NOW),
    ).toBe(true);
    expect(
      await isPurposeAuthorized(deps, ctx, 'MENTORSHIP', 'STAFF', LATER),
    ).toBe(false);
    expect(
      await isPurposeAuthorized(
        deps,
        ctx,
        'MENTORSHIP',
        'SAME_SCHOOL_ALUMNI',
        NOW,
      ),
    ).toBe(false);
  });

  it('FR-015 a revocation is a new attributable version and is audited without values', async () => {
    const { db, deps, ctx } = await setup();
    await putPurposeGrant(deps, ctx, 'RESEARCH', {
      ...WINDOW,
      expected_version: 0,
      intent_id: 'r',
    });
    await revokePurposeGrant(deps, ctx, 'RESEARCH', {
      expected_version: 1,
      intent_id: 'r-revoke',
    });
    expect(db.alumni_purpose_grants.rows.map((r) => r.version)).toEqual([1, 2]);
    expect(db.alumni_purpose_grants.rows[0].revoked_at).toBeNull();
    expect(db.alumni_purpose_grants.rows[1].revoked_at).toEqual(NOW);
    const events = deps.auditMock.logAwait.mock.calls.map(
      (c: unknown[]) => (c[0] as { resourceType: string }).resourceType,
    );
    expect(events).toEqual(['alumni.grant.created', 'alumni.grant.revoked']);
    // The audited records (argument 0) carry no profile values; argument 1 is
    // only the transaction handle the audit row is written through.
    const audited = deps.auditMock.logAwait.mock.calls.map(
      (c: unknown[]) => c[0],
    );
    const auditedJson = JSON.stringify(audited);
    for (const value of [
      'legacy@example.com',
      '+233200000000',
      'Ama Mensah',
      'Kumasi',
    ]) {
      expect(auditedJson).not.toContain(value);
    }
    expect(
      audited.map((a: { changes: Record<string, unknown> }) =>
        Object.keys(a.changes).sort(),
      ),
    ).toEqual([
      ['actor_kind', 'purpose', 'version'],
      ['actor_kind', 'purpose', 'version'],
    ]);
  });

  it('FR-010 compare-and-set refuses a stale expected version', async () => {
    const { deps, ctx } = await setup();
    await putPurposeGrant(deps, ctx, 'RESEARCH', {
      ...WINDOW,
      expected_version: 0,
      intent_id: 'r1',
    });
    await expect(
      putPurposeGrant(deps, ctx, 'RESEARCH', {
        ...WINDOW,
        expected_version: 0,
        intent_id: 'r2',
      }),
    ).rejects.toMatchObject({
      response: { code: 'ALUMNI.GRANT.VERSION_CONFLICT' },
    });
  });

  it('FR-010 a replayed intent returns the first version and a reused intent with a different body is refused', async () => {
    const { db, deps, ctx } = await setup();
    const body = { ...WINDOW, expected_version: 0, intent_id: 'same' };
    await putPurposeGrant(deps, ctx, 'RESEARCH', body);
    await putPurposeGrant(deps, ctx, 'RESEARCH', body);
    expect(db.alumni_purpose_grants.rows).toHaveLength(1);
    await expect(
      putPurposeGrant(deps, ctx, 'RESEARCH', {
        ...body,
        audience: 'SAME_SCHOOL_ALUMNI',
      }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('FR-010 refuses a window that has already ended', async () => {
    const { deps, ctx } = await setup();
    await expect(
      putPurposeGrant(deps, ctx, 'RESEARCH', {
        ...WINDOW,
        window_end: new Date('2026-01-01T00:00:00Z'),
        expected_version: 0,
        intent_id: 'old',
      }),
    ).rejects.toMatchObject({ response: { code: 'ALUMNI.GRANT.EXPIRED' } });
  });
});

describe('FR-003 staff and institution objectives never grant', () => {
  it('FR-003 a staff context cannot create a grant on the alumnus behalf', async () => {
    const db = makeFakePrisma();
    const deps = seedAlumnus(db, NOW);
    const staff = await resolveStaffCtx(deps, TENANT, ALUMNUS, USER, {
      tenantWide: true,
      organizationIds: [],
    });
    await expect(
      putPurposeGrant(deps, staff, 'FUNDRAISING', {
        ...WINDOW,
        expected_version: 0,
        intent_id: 'staff',
      }),
    ).rejects.toMatchObject({ response: { code: 'ALUMNI.CONSENT.REQUIRED' } });
    expect(db.alumni_purpose_grants.rows).toHaveLength(0);
  });

  it('FR-004 a staff context outside the alumnus leaf school is not found', async () => {
    const db = makeFakePrisma();
    const deps = seedAlumnus(db, NOW);
    await expect(
      resolveStaffCtx(deps, TENANT, ALUMNUS, USER, {
        tenantWide: false,
        organizationIds: [OTHER_SCHOOL],
      }),
    ).rejects.toThrow('Alumni not found');
  });

  it('FR-003 without an alumni-login adapter no subject can be resolved', async () => {
    const db = makeFakePrisma();
    const deps = {
      ...seedAlumnus(db, NOW),
      ports: UNCONFIGURED_ALUMNI_CONSENT_PORTS,
    };
    await expect(resolveSubjectCtx(deps, TENANT, USER)).rejects.toThrow(
      'Alumni not found',
    );
  });

  it('FR-003 a minor is never a subject', async () => {
    const db = makeFakePrisma();
    const deps = seedAlumnus(db, NOW);
    deps.ports.resolveSubject.mockResolvedValue({
      alumniId: ALUMNUS,
      adult: false,
    });
    await expect(resolveSubjectCtx(deps, TENANT, USER)).rejects.toThrow(
      'Alumni not found',
    );
  });
});
