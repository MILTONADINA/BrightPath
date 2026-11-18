import { CTX, INTENT, ORG, fakeDeps, rejection } from './alumni-event-model.spec-fixtures';
import { createAlumniEvent } from './alumni-event-version.helper';

const body = {
  intent_id: INTENT,
  organization_id: ORG,
  title: 'Gala',
  event_type: 'gala',
  local_start: '2026-12-12T18:00',
};

describe('createAlumniEvent reference checks', () => {
  it('refuses a missing school-local start', async () => {
    const deps = fakeDeps();
    const refused = await rejection(createAlumniEvent(deps, CTX, { ...body, local_start: null } as never));
    expect(refused.code).toBe('ALUMNI.EVENT.PUBLICATION_REFUSED');
    expect(deps.db.alumni_events.create).not.toHaveBeenCalled();
  });

  it('stores a validated location and refuses an unknown policy version', async () => {
    const deps = fakeDeps();
    deps.db.alumni_event_locations.findFirst.mockResolvedValue({ id: 'loc-1' });
    await createAlumniEvent(deps, CTX, { ...body, location_ref_id: 'loc-1' } as never);
    expect(deps.db.alumni_event_versions.create.mock.calls[0][0].data.location_ref_id).toBe('loc-1');
    expect(deps.db.alumni_event_locations.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'loc-1',
      tenant_id: CTX.tenantId,
      organization_id: ORG,
    });

    deps.db.alumni_event_registration_policies.findFirst.mockResolvedValue(null);
    const missing = await rejection(createAlumniEvent(deps, CTX, { ...body, policy_version_id: 'pol-1' } as never));
    expect(missing.code).toBe('ALUMNI.EVENT.POLICY_REQUIRED');

    deps.db.alumni_event_registration_policies.findFirst.mockResolvedValue({ id: 'pol-1' });
    await createAlumniEvent(deps, CTX, { ...body, policy_version_id: 'pol-1', location_ref_id: 'loc-1' } as never);
    expect(deps.db.alumni_event_versions.create.mock.calls.at(-1)[0].data.policy_version_id).toBe('pol-1');
  });
});
