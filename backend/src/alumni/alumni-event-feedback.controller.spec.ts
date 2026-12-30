import { readFileSync } from 'fs';
import { join } from 'path';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DECORATORS } from '@nestjs/swagger';
import { ErrorCode } from '../common/errors/error-codes';
import { UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  ALUMNI_OEC_FLAG_KEY,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';
import { AlumniEventFeedbackController } from './alumni-event-feedback.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

/**
 * FR-013 / US-48.8 wiring: the feedback route is compiled, flag-gated by
 * `alumni.eventops.enabled`, documented, and refuses a non-participant.
 */
const proto = AlumniEventFeedbackController.prototype;
const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const P1 = '55555555-5555-4555-8555-555555555551';

describe('FR-013 US-48.8 AlumniEventFeedbackController wiring', () => {
  it('FR-013 exposes POST /alumni/events/:id/feedback', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, AlumniEventFeedbackController),
    ).toBe('alumni/events');
    expect(Reflect.getMetadata(PATH_METADATA, proto.submit)).toBe(
      ':id/feedback',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, proto.submit)).toBe(
      RequestMethod.POST,
    );
  });

  it('FR-013 is guarded and gated by alumni.eventops.enabled', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, AlumniEventFeedbackController),
    ).toEqual([SupabaseGuard, RolesGuard, AlumniOecReleaseGuard]);
    expect(
      Reflect.getMetadata(ALUMNI_OEC_FLAG_KEY, AlumniEventFeedbackController),
    ).toBe('alumni.eventops.enabled');
  });

  it('US-48.8 answers RELEASE.OPERATION.DISABLED while the profile is unsigned', () => {
    const guard = new AlumniOecReleaseGuard(
      new Reflector(),
      UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS,
    );
    let code: string | undefined;
    try {
      guard.canActivate({
        getHandler: () => proto.submit,
        getClass: () => AlumniEventFeedbackController,
      } as never);
    } catch (error) {
      code = (error as { getResponse(): { code: string } }).getResponse().code;
    }
    expect(code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  });

  it('FR-013 documents a 2xx response type and the Idempotency-Key header', () => {
    const responses = Reflect.getMetadata(
      DECORATORS.API_RESPONSE,
      proto.submit,
    ) as Record<string, { type?: unknown }>;
    const success = Object.entries(responses).find(([status]) =>
      status.startsWith('2'),
    );
    expect(success?.[1].type).toBeDefined();
    // @nestjs/swagger 11 records a method-level @ApiHeader as an `in: 'header'` parameter.
    const headers = (
      Reflect.getMetadata(DECORATORS.API_PARAMETERS, proto.submit) as Array<{
        name: string;
        in: string;
      }>
    ).filter((p) => p.in === 'header');
    expect(headers.map((h) => h.name)).toContain('Idempotency-Key');
  });

  it('US-48.8 a principal with no alumnus binding is refused (attendance alone never authorizes)', async () => {
    const prisma = {
      alumni_identity_bindings: { findFirst: jest.fn(async () => null) },
      alumni_event_feedback_grants: { findFirst: jest.fn() },
      alumni_event_feedback_responses: { create: jest.fn() },
    };
    const audit = { logAwait: jest.fn(async () => undefined) };
    const controller = new AlumniEventFeedbackController(
      prisma as never,
      audit as never,
    );
    const req = { user: { sub: 'attendee-1', tenant_id: T } } as never;
    let code: string | undefined;
    try {
      await controller.submit(
        { id: EVENT },
        {
          intent_id: 'feedback-intent-0001',
          organization_id: ORG,
          participant_id: P1,
          answers: [{ question_ref: 'venue', choice_ref: 'good' }],
        },
        req,
      );
    } catch (error) {
      code = (error as { getResponse(): { code: string } }).getResponse().code;
    }
    expect(code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      prisma.alumni_event_feedback_responses.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-013 keeps the controller under the 150-line cap with logic in the helper', () => {
    const source = readFileSync(
      join(__dirname, 'alumni-event-feedback.controller.ts'),
      'utf8',
    );
    expect(source.split('\n').length).toBeLessThanOrEqual(150);
    expect(source).not.toMatch(
      /prisma\.\w+\.(create|update|findFirst|findMany)/,
    );
  });
});
