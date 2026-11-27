/**
 * BP-BLUEPRINT-0700-001 (feature 46, OWNER-EVENT-001: alumni events stay
 * disabled in V1) under BP-ERROR-CONTRACT-001: the school administrator's
 * GET /api/v1/alumni/events refusal is the REGISTERED
 * ALUMNI.EVENT.CAPABILITY_REQUIRED, stamped with its own message key by the
 * real HttpExceptionFilter, through the real AlumniEventCapabilityGuard and
 * the production deny-all grant source. The 2026-11-26 local staging re-record
 * logged this code as registry_unknown_code and the envelope said
 * error.unregistered.
 */
import { INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  ALUMNI_EVENT_GRANT_SOURCE,
  AlumniEventCapabilityGuard,
  DenyAllAlumniEventGrantSource,
} from './alumni-event-capability.guard';
import { AlumniEventModelController } from './alumni-event-model.controller';
import { AlumniEventPublishGrantGuard } from './alumni-event-staff-grant.guard';
import { AlumniOecReleaseGuard } from './alumni-oec-release.guard';
import { AlumniEventModelService } from './alumni-event-model.service';

const REQ = 'BP-BLUEPRINT-0700-001';
const TENANT = '5e1f0001-0000-4000-8000-000000000001';
const ADMIN = '5e1f000d-0000-4000-8000-000000000002';

describe(`${REQ} GET /alumni/events refusal carries a registered code (BP-ERROR-CONTRACT-001)`, () => {
  let app: INestApplication;
  const model = { deps: {} };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AlumniEventModelController],
      providers: [
        AlumniEventCapabilityGuard,
        {
          provide: ALUMNI_EVENT_GRANT_SOURCE,
          useClass: DenyAllAlumniEventGrantSource,
        },
        { provide: AlumniEventModelService, useValue: model },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    })
      // Authentication is not under test: publish the seeded administrator
      // the way SupabaseStrategy does.
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: {
          switchToHttp(): { getRequest(): Record<string, unknown> };
        }) => {
          ctx.switchToHttp().getRequest().user = {
            sub: ADMIN,
            userId: ADMIN,
            tenant_id: TENANT,
          };
          return true;
        },
      })
      // Only the publish route carries these guards; none is on the read
      // under test, and each refuses here so nothing can widen it.
      .overrideGuard(AlumniEventPublishGrantGuard)
      .useValue({ canActivate: () => false })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => false })
      .overrideGuard(AlumniOecReleaseGuard)
      .useValue({ canActivate: () => false })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it(`${REQ}: the administrator without an alumni events grant gets 403 ALUMNI.EVENT.CAPABILITY_REQUIRED with its own registered key`, async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/alumni/events');
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.data).toBeNull();
    const { correlation_id, request_id } = res.body.error as Record<
      string,
      unknown
    >;
    expect(typeof correlation_id).toBe('string');
    expect(request_id).toBe(correlation_id);
    expect(res.body.error).toEqual({
      correlation_id,
      request_id,
      code: 'ALUMNI.EVENT.CAPABILITY_REQUIRED',
      message: 'This alumni event operation is not granted',
      message_key: 'error.alumni.event.capability_required',
      envelope_version: 1,
      retryable: false,
      retryability: 'never',
      reconciliation: 'read_status_by_intent',
      client_transition: 'unavailable',
      user_key: 'errors.alumni.event.capability_required',
      next_action: 'CONTACT_ADMINISTRATOR',
    });
    expect(JSON.stringify(res.body)).not.toContain(TENANT);
    expect(JSON.stringify(res.body)).not.toContain(ADMIN);
  });
});
