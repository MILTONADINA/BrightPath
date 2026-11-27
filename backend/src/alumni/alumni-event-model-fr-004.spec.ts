import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { createAlumniEvent } from './alumni-event-version.helper';
import { publicationVerdict } from '../common/graph-alumni-event-model-policy-helper';
import {
  CTX,
  INTENT,
  ORG,
  fakeDeps,
  rejection,
} from './alumni-event-model.spec-fixtures';
import { AlumniEventCreateDto } from './dto/alumni-event-model.dto';

describe('FR-004 provider session is a separate, profile-gated reference', () => {
  const body = {
    intent_id: INTENT,
    organization_id: ORG,
    title: 'T',
    event_type: 'webinar',
    local_start: '2026-12-12T18:00',
  };

  it('the DTO refuses a meeting URL and password (forbidNonWhitelisted)', async () => {
    const dto = plainToInstance(AlumniEventCreateDto, {
      ...body,
      meeting_url: 'https://x',
      meeting_password: 'p',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'meeting_password',
      'meeting_url',
    ]);
  });

  it('a provider-session reference is refused while virtual events are off', async () => {
    const deps = fakeDeps();
    const refused = await rejection(
      createAlumniEvent(deps, CTX, {
        ...body,
        provider_session_ref: INTENT,
      } as AlumniEventCreateDto),
    );
    expect(refused.code).toBe('ALUMNI.EVENT.PROVIDER_SESSION_DISABLED');
    expect(deps.logAwait).toHaveBeenCalled();
    expect(deps.db.alumni_event_versions.create).not.toHaveBeenCalled();
  });

  it('a version carrying a provider reference cannot be published', () => {
    expect(
      publicationVerdict({
        localStart: '2026-12-12T18:00',
        localEnd: '2026-12-12T19:00',
        timezone: 'Africa/Nairobi',
        ruleVersion: '2025b',
        locationValidated: true,
        policyVersionId: 'p',
        providerSessionRef: 'ref',
      }),
    ).toMatchObject({ ok: false, missing: ['provider_session_contract'] });
  });
});
