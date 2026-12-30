import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  createRegistrationPolicy,
  versionRegistrationPolicy,
} from './alumni-event-setup.helper';
import { requestReservation } from './alumni-reservation-transition.helper';
import {
  ALUMNUS,
  CTX,
  EVENT,
  INTENT,
  ORG,
  POLICY,
  arrangeReservable,
  fakeDeps,
  openPolicy,
  rejection,
} from './alumni-event-model.spec-fixtures';
import {
  AlumniEventCreateDto,
  type AlumniEventPolicyCreateDto,
} from './dto/alumni-event-model.dto';

describe('FR-005 capacity and window come from a versioned registration policy', () => {
  const values: AlumniEventPolicyCreateDto = {
    intent_id: INTENT,
    organization_id: ORG,
    capacity: 50,
    window_start: '2026-11-01T00:00:00Z',
    window_end: '2026-12-10T00:00:00Z',
    waitlist_enabled: false,
    hold_minutes: 0,
  };

  it('an event cannot carry its own capacity or window', async () => {
    const dto = plainToInstance(AlumniEventCreateDto, {
      intent_id: INTENT,
      organization_id: ORG,
      title: 'T',
      event_type: 'reunion',
      capacity: 10,
      registration_window: 'x',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'capacity',
      'registration_window',
    ]);
  });

  it('a hold without a durable expiry job, or a reversed window, is refused', async () => {
    const deps = fakeDeps();
    const hold = await rejection(
      createRegistrationPolicy(deps, CTX, { ...values, hold_minutes: 30 }),
    );
    expect(hold.code).toBe('ALUMNI.EVENT.POLICY_VALUES_INVALID');
    expect(hold.body.details).toMatchObject({ fields: ['hold_minutes'] });
    const reversed = await rejection(
      createRegistrationPolicy(deps, CTX, {
        ...values,
        window_end: '2026-10-01T00:00:00Z',
      }),
    );
    expect(reversed.body.details).toMatchObject({ fields: ['window_order'] });
  });

  it('creates version 1 and versions with CAS', async () => {
    const deps = fakeDeps();
    const created = await createRegistrationPolicy(deps, CTX, values);
    expect(created).toMatchObject({
      version: 1,
      capacity: 50,
      organization_id: ORG,
    });
    deps.db.alumni_event_registration_policies.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        ...openPolicy(),
        policy_family_id: POLICY,
        version: 2,
      });
    const stale = await rejection(
      versionRegistrationPolicy(deps, CTX, POLICY, {
        ...values,
        intent_id: INTENT,
        expected_version: 1,
      }),
    );
    expect(stale.code).toBe('ALUMNI.EVENT.POLICY_VERSION_STALE');
  });

  it('registration before the window opens is refused; after it closes the receipt is expired', async () => {
    const early = fakeDeps(
      undefined,
      { eventConsent: async () => true },
      undefined,
      new Date('2026-10-01T00:00:00Z'),
    );
    arrangeReservable(early);
    expect(
      (
        await rejection(
          requestReservation(early, CTX, EVENT, {
            intent_id: INTENT,
            alumni_id: ALUMNUS,
          }),
        )
      ).code,
    ).toBe('ALUMNI.RESERVATION.WINDOW_NOT_OPEN');
    const late = fakeDeps(
      undefined,
      { eventConsent: async () => true },
      undefined,
      new Date('2026-12-11T00:00:00Z'),
    );
    arrangeReservable(late);
    const receipt = await requestReservation(late, CTX, EVENT, {
      intent_id: INTENT,
      alumni_id: ALUMNUS,
    });
    expect(receipt.state).toBe('expired');
  });
});
