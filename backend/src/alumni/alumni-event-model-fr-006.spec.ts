import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { createAlumniEvent } from './alumni-event-version.helper';
import {
  CTX,
  INTENT,
  INTENT_2,
  ORG,
  fakeDeps,
  rejection,
} from './alumni-event-model.spec-fixtures';
import { AlumniEventCreateDto } from './dto/alumni-event-model.dto';

describe('FR-006 fees are a separate finance obligation; no payment flag on the event', () => {
  const body = {
    intent_id: INTENT,
    organization_id: ORG,
    title: 'Gala',
    event_type: 'gala',
    local_start: '2026-12-12T18:00',
  };

  it('a payment flag is refused by the DTO and by the helper', async () => {
    const dto = plainToInstance(AlumniEventCreateDto, { ...body, paid: true });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toEqual(['paid']);
    const deps = fakeDeps();
    expect(
      (
        await rejection(
          createAlumniEvent(deps, CTX, {
            ...body,
            paid: true,
          } as unknown as AlumniEventCreateDto),
        )
      ).code,
    ).toBe('ALUMNI.EVENT.FIELD_FORBIDDEN');
  });

  it('an obligation reference must resolve in the finance ledger', async () => {
    const deps = fakeDeps();
    const refused = await rejection(
      createAlumniEvent(deps, CTX, { ...body, fee_obligation_ref: INTENT_2 }),
    );
    expect(refused.code).toBe('ALUMNI.EVENT.FEE_OBLIGATION_UNRESOLVED');
    expect(deps.db.alumni_events.create).not.toHaveBeenCalled();
  });

  it('a resolved obligation is stored as a reference only', async () => {
    const deps = fakeDeps(undefined, {
      feeObligation: async () => ({ currency: 'KES' }),
    });
    await createAlumniEvent(deps, CTX, {
      ...body,
      fee_obligation_ref: INTENT_2,
    });
    const version = deps.db.alumni_event_versions.create.mock.calls[0][0].data;
    expect(version.fee_obligation_ref).toBe(INTENT_2);
    expect(Object.keys(version)).not.toEqual(
      expect.arrayContaining(['paid', 'payment_status', 'amount']),
    );
  });
});
