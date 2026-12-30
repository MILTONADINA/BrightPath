import { validateEventLocation } from './alumni-event-setup.helper';
import { createAlumniEvent } from './alumni-event-version.helper';
import {
  CTX,
  INTENT,
  ORG,
  OTHER_ORG,
  fakeDeps,
  rejection,
} from './alumni-event-model.spec-fixtures';
import type {
  AlumniEventCreateDto,
  AlumniEventLocationValidateDto,
} from './dto/alumni-event-model.dto';

describe('FR-002 venue reference or validated location; no free-text place', () => {
  const location = (over: Partial<AlumniEventLocationValidateDto>) =>
    ({
      intent_id: INTENT,
      organization_id: ORG,
      kind: 'SCHOOL_VENUE',
      ...over,
    }) as AlumniEventLocationValidateDto;

  it('refuses an external location while the validation method is undecided', async () => {
    const deps = fakeDeps();
    const refused = await rejection(
      validateEventLocation(
        deps,
        CTX,
        location({ kind: 'EXTERNAL', external_ref: 'Hotel X' }),
      ),
    );
    expect(refused.code).toBe('ALUMNI.EVENT.LOCATION_UNVALIDATED');
    expect(deps.db.alumni_event_locations.create).not.toHaveBeenCalled();
  });

  it('refuses a school venue the venue authority does not resolve', async () => {
    const deps = fakeDeps();
    const refused = await rejection(
      validateEventLocation(deps, CTX, location({ venue_ref: INTENT })),
    );
    expect(refused.code).toBe('ALUMNI.EVENT.LOCATION_UNVALIDATED');
  });

  it('records a resolved school venue as a validated reference', async () => {
    const deps = fakeDeps(undefined, {
      schoolVenue: async () => ({ display_name: 'Main hall' }),
    });
    const result = await validateEventLocation(
      deps,
      CTX,
      location({ venue_ref: INTENT }),
    );
    expect(result).toMatchObject({ kind: 'SCHOOL_VENUE' });
    expect(
      deps.db.alumni_event_locations.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: CTX.tenantId,
      organization_id: ORG,
      validation_method: 'school_venue_registry',
    });
  });

  it('refuses a free-text location field and another school’s scope', async () => {
    const deps = fakeDeps();
    const body = {
      intent_id: INTENT,
      organization_id: ORG,
      title: 'T',
      event_type: 'reunion',
      location: 'Somewhere',
    };
    expect(
      (
        await rejection(
          createAlumniEvent(deps, CTX, body as unknown as AlumniEventCreateDto),
        )
      ).code,
    ).toBe('ALUMNI.EVENT.FIELD_FORBIDDEN');
    const other = await rejection(
      validateEventLocation(
        deps,
        CTX,
        location({ organization_id: OTHER_ORG }),
      ),
    );
    expect(other.status).toBe(404);
  });
});
