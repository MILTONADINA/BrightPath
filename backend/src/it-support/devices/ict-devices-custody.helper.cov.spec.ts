import { mutationResult } from './ict-devices-custody.helper';

const when = new Date('2026-05-01T00:00:00.000Z');

describe('mutationResult', () => {
  const device = {
    id: 'dev-1',
    organization_id: 'org-test-1',
    asset_tag: 'TAG-1',
    type: 'laptop',
    status: 'in_service',
    current_custodian_id: null,
    location: null,
    version: 1,
    created_at: when,
    updated_at: when,
  };

  it('projects the device and omits a missing custody event', () => {
    const out = mutationResult(device as never, null, true);
    expect(out.replayed).toBe(true);
    expect(out.custody_event).toBeNull();
    expect(out.device).toMatchObject({
      id: 'dev-1',
      asset_tag: 'TAG-1',
      created_at: when.toISOString(),
    });
  });

  it('projects the custody event when one was written', () => {
    const event = {
      id: 'evt-1',
      device_id: 'dev-1',
      sequence_no: 1,
      from_custodian_id: null,
      to_custodian_id: 'person-1',
      effective_at: when,
      reason: 'issue',
      actor_id: 'actor-1',
    };
    const out = mutationResult(device as never, event as never, false);
    expect(out.custody_event).toMatchObject({
      id: 'evt-1',
      to_custodian_id: 'person-1',
      effective_at: when.toISOString(),
    });
  });
});
