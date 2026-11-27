import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { requestReservation } from './alumni-reservation-transition.helper';
import {
  ALUMNUS,
  CTX,
  EVENT,
  INTENT,
  ORG,
  arrangeReservable,
  fakeDeps,
  rejection,
} from './alumni-event-model.spec-fixtures';
import { AlumniEventCreateDto } from './dto/alumni-event-model.dto';

describe('US-46.2 audience is derived on the server and provider sessions are separate', () => {
  it('audience, meeting URL and password grant nothing and are not stored', async () => {
    const dto = plainToInstance(AlumniEventCreateDto, {
      intent_id: INTENT,
      organization_id: ORG,
      title: 'T',
      event_type: 'webinar',
      audience: 'all-alumni',
      meeting_url: 'https://meet',
      meeting_password: 'secret',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'audience',
      'meeting_password',
      'meeting_url',
    ]);
  });

  it('recipients come from server facts: another school’s alumnus is not found', async () => {
    const deps = fakeDeps(undefined, { eventConsent: async () => true });
    arrangeReservable(deps);
    deps.db.alumni.findFirst.mockResolvedValue(null);
    const refused = await rejection(
      requestReservation(deps, CTX, EVENT, {
        intent_id: INTENT,
        alumni_id: ALUMNUS,
      }),
    );
    expect(refused.status).toBe(404);
  });

  it('consent must be recorded for the event purpose', async () => {
    const deps = fakeDeps(undefined, { eventConsent: async () => false });
    arrangeReservable(deps);
    expect(
      (
        await rejection(
          requestReservation(deps, CTX, EVENT, {
            intent_id: INTENT,
            alumni_id: ALUMNUS,
          }),
        )
      ).code,
    ).toBe('ALUMNI.AUDIENCE.NOT_ELIGIBLE');
  });
});
