import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AlumniEventReservationsController } from './alumni-event-reservations.controller';
import { routeOf } from './alumni-event-model.us-routes.spec-fixtures';
import { ALUMNUS, INTENT } from './alumni-event-model.spec-fixtures';
import { AlumniEventReservationCreateDto } from './dto/alumni-event-model.dto';

describe('US-46.6 capacity and safeguarding are reserved per guest', () => {
  it('a guest count without guest records is refused', async () => {
    const dto = plainToInstance(AlumniEventReservationCreateDto, {
      intent_id: INTENT,
      alumni_id: ALUMNUS,
      guest_count: 3,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toEqual(['guest_count']);
  });

  it('each guest needs minimum identity, an adult attestation and consent evidence', async () => {
    const dto = plainToInstance(AlumniEventReservationCreateDto, {
      intent_id: INTENT,
      alumni_id: ALUMNUS,
      guests: [{ display_name: 'G' }],
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    const nested =
      errors
        .find((e) => e.property === 'guests')
        ?.children?.[0]?.children?.map((c) => c.property) ?? [];
    expect(nested.sort()).toEqual(['adult_attested', 'consent_ref']);
  });

  it('one guest is cancelled through its own route', () => {
    expect(routeOf(AlumniEventReservationsController, 'cancelGuest').path).toBe(
      'reservations/:id/guests/:guestId/cancel',
    );
  });
});
