import { intentDigest } from './alumni-event-model.helper';
import {
  validateEventLocation,
  versionRegistrationPolicy,
} from './alumni-event-setup.helper';
import {
  CTX,
  INTENT,
  ORG,
  OTHER_ORG,
  POLICY,
  TENANT,
  fakeDeps,
  rejection,
} from './alumni-event-model.spec-fixtures';

const policyBody = {
  intent_id: INTENT,
  expected_version: 1,
  capacity: 20,
  window_start: '2026-11-01T00:00:00.000Z',
  window_end: '2026-12-01T00:00:00.000Z',
  waitlist_enabled: false,
  hold_minutes: 0,
};
const latest = {
  id: 'pv-1',
  organization_id: ORG,
  policy_family_id: POLICY,
  version: 1,
};

describe('versionRegistrationPolicy', () => {
  it('appends version+1 for the latest scoped family version, never editing the old row', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_registration_policies.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(latest);
    const view = await versionRegistrationPolicy(deps, CTX, POLICY, policyBody);
    expect(view).toMatchObject({
      version: 2,
      policy_id: POLICY,
      organization_id: ORG,
    });
    expect(
      deps.db.alumni_event_registration_policies.findFirst,
    ).toHaveBeenLastCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: { in: [ORG] },
        policy_family_id: POLICY,
      },
      orderBy: { version: 'desc' },
    });
    expect(
      deps.db.alumni_event_registration_policies.update,
    ).not.toHaveBeenCalled();
  });

  it('answers not found for a family outside the caller scope', async () => {
    const deps = fakeDeps();
    expect(
      (
        await rejection(
          versionRegistrationPolicy(deps, CTX, POLICY, policyBody),
        )
      ).status,
    ).toBe(404);
    expect(
      deps.db.alumni_event_registration_policies.create,
    ).not.toHaveBeenCalled();
  });

  it('refuses a stale expected version and reports both versions', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_registration_policies.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...latest, version: 3 });
    const refused = await rejection(
      versionRegistrationPolicy(deps, CTX, POLICY, policyBody),
    );
    expect(refused.code).toBe('ALUMNI.EVENT.POLICY_VERSION_STALE');
    expect(refused.body.details).toMatchObject({
      expected_version: 1,
      current_version: 3,
    });
  });

  it('refuses incomplete policy values before any read', async () => {
    const deps = fakeDeps();
    const refused = await rejection(
      versionRegistrationPolicy(deps, CTX, POLICY, {
        ...policyBody,
        capacity: undefined,
      } as never),
    );
    expect(refused.code).toBe('ALUMNI.EVENT.POLICY_VALUES_INVALID');
    expect(deps.db.$transaction).not.toHaveBeenCalled();
  });

  it('replays an identical intent and rejects a reused intent with a different body', async () => {
    const deps = fakeDeps();
    const digest = intentDigest('policy.version', {
      policyId: POLICY,
      body: policyBody,
    });
    const row = {
      ...latest,
      version: 2,
      capacity: 20,
      window_start: new Date(),
      window_end: new Date(),
      waitlist_enabled: false,
      hold_minutes: 0,
      request_digest: digest,
    };
    deps.db.alumni_event_registration_policies.findFirst.mockResolvedValue(row);
    expect(
      (await versionRegistrationPolicy(deps, CTX, POLICY, policyBody)).version,
    ).toBe(2);
    expect(
      deps.db.alumni_event_registration_policies.create,
    ).not.toHaveBeenCalled();
    deps.db.alumni_event_registration_policies.findFirst.mockResolvedValue({
      ...row,
      request_digest: 'other',
    });
    expect(
      (
        await rejection(
          versionRegistrationPolicy(deps, CTX, POLICY, policyBody),
        )
      ).status,
    ).toBe(409);
  });
});

describe('validateEventLocation', () => {
  const body = {
    intent_id: INTENT,
    organization_id: ORG,
    kind: 'SCHOOL_VENUE' as const,
    venue_ref: 'hall-1',
  };

  it('refuses external or reference-less locations and audits the refusal', async () => {
    const deps = fakeDeps();
    const external = await rejection(
      validateEventLocation(deps, CTX, { ...body, kind: 'EXTERNAL' } as never),
    );
    expect(external.code).toBe('ALUMNI.EVENT.LOCATION_UNVALIDATED');
    expect(external.body.details).toMatchObject({
      reason: 'external_validation_undecided',
    });
    const noRef = await rejection(
      validateEventLocation(deps, CTX, {
        ...body,
        venue_ref: undefined,
      } as never),
    );
    expect(noRef.body.details).toMatchObject({ reason: 'venue_ref_required' });
    expect(deps.logAwait).toHaveBeenCalledTimes(2);
    expect(deps.db.alumni_event_locations.create).not.toHaveBeenCalled();
  });

  it('refuses an organization outside the caller scope', async () => {
    const deps = fakeDeps();
    await expect(
      validateEventLocation(deps, CTX, { ...body, organization_id: OTHER_ORG }),
    ).rejects.toBeDefined();
  });

  it('refuses a venue the school registry does not resolve', async () => {
    const deps = fakeDeps(undefined, {
      schoolVenue: jest.fn().mockResolvedValue(null),
    } as never);
    expect((await rejection(validateEventLocation(deps, CTX, body))).code).toBe(
      'ALUMNI.EVENT.LOCATION_UNVALIDATED',
    );
    expect(deps.db.alumni_event_locations.create).not.toHaveBeenCalled();
  });

  it('records a resolved venue and replays an identical intent without resolving again', async () => {
    const schoolVenue = jest
      .fn()
      .mockResolvedValue({ display_name: 'Main hall' });
    const deps = fakeDeps(undefined, { schoolVenue } as never);
    const out = await validateEventLocation(deps, CTX, body);
    expect(out.kind).toBe('SCHOOL_VENUE');
    expect(schoolVenue).toHaveBeenCalledWith(TENANT, ORG, 'hall-1');
    const digest = intentDigest('location.validate', body);
    deps.db.alumni_event_locations.findFirst.mockResolvedValue({
      id: 'loc-1',
      kind: 'SCHOOL_VENUE',
      request_digest: digest,
    });
    expect(await validateEventLocation(deps, CTX, body)).toEqual({
      location_ref_id: 'loc-1',
      kind: 'SCHOOL_VENUE',
    });
    expect(schoolVenue).toHaveBeenCalledTimes(1);
    deps.db.alumni_event_locations.findFirst.mockResolvedValue({
      id: 'loc-1',
      kind: 'SCHOOL_VENUE',
      request_digest: 'other',
    });
    expect(
      (await rejection(validateEventLocation(deps, CTX, body))).status,
    ).toBe(409);
  });
});
