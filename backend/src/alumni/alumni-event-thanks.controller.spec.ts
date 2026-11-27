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
import { AlumniEventThanksController } from './alumni-event-thanks.controller';
import { UNCONFIGURED_EVENT_OPS_PORTS } from './alumni-event-ops.ports';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

/**
 * FR-014 / US-48.9 wiring: the replacement thank-you routes are compiled,
 * flag-gated by `alumni.eventops.enabled`, documented, and deny by default.
 */
const proto = AlumniEventThanksController.prototype;

describe('FR-014 US-48.9 AlumniEventThanksController wiring', () => {
  it('FR-014 exposes compose and dispatch under /alumni/events as POST routes', () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, AlumniEventThanksController),
    ).toBe('alumni/events');
    expect(Reflect.getMetadata(PATH_METADATA, proto.compose)).toBe(
      ':id/thanks',
    );
    expect(Reflect.getMetadata(PATH_METADATA, proto.dispatch)).toBe(
      ':id/thanks/:childId/dispatch',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, proto.compose)).toBe(
      RequestMethod.POST,
    );
    expect(Reflect.getMetadata(METHOD_METADATA, proto.dispatch)).toBe(
      RequestMethod.POST,
    );
  });

  it('FR-014 is guarded by auth, roles and the feature-48 release guard and gated by alumni.eventops.enabled', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      AlumniEventThanksController,
    );
    expect(guards).toEqual([SupabaseGuard, RolesGuard, AlumniOecReleaseGuard]);
    expect(
      Reflect.getMetadata(ALUMNI_OEC_FLAG_KEY, AlumniEventThanksController),
    ).toBe('alumni.eventops.enabled');
  });

  it('US-48.9 answers RELEASE.OPERATION.DISABLED before any domain read while the profile is unsigned', () => {
    const guard = new AlumniOecReleaseGuard(
      new Reflector(),
      UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS,
    );
    const context = {
      getHandler: () => proto.dispatch,
      getClass: () => AlumniEventThanksController,
    } as never;
    try {
      guard.canActivate(context);
      throw new Error('expected the release guard to refuse');
    } catch (error) {
      expect(
        (error as { getResponse(): { code: string } }).getResponse().code,
      ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    }
  });

  it('FR-014 documents a 2xx response type and the Idempotency-Key header on both routes', () => {
    for (const handler of [proto.compose, proto.dispatch]) {
      const responses = Reflect.getMetadata(
        DECORATORS.API_RESPONSE,
        handler,
      ) as Record<string, { type?: unknown }>;
      const success = Object.entries(responses).find(([status]) =>
        status.startsWith('2'),
      );
      expect(success?.[1].type).toBeDefined();
      // @nestjs/swagger 11 records a method-level @ApiHeader as an `in: 'header'` parameter.
      const headers = (
        Reflect.getMetadata(DECORATORS.API_PARAMETERS, handler) as Array<{
          name: string;
          in: string;
        }>
      ).filter((p) => p.in === 'header');
      expect(headers.map((h) => h.name)).toContain('Idempotency-Key');
    }
  });

  it('US-48.9 the controller delegates and refuses when grants deny (deny by default)', async () => {
    const prisma = {
      alumni_event_thanks: { findFirst: jest.fn() },
      alumni_event_thanks_dispatches: { findFirst: jest.fn() },
    };
    const audit = { logAwait: jest.fn(async () => undefined) };
    const grants = { capabilitiesFor: jest.fn(async () => new Set()) };
    const controller = new AlumniEventThanksController(
      prisma as never,
      audit as never,
      grants as never,
      UNCONFIGURED_EVENT_OPS_PORTS,
    );
    const req = {
      user: {
        sub: 'dispatcher-1',
        tenant_id: '11111111-1111-4111-8111-111111111111',
      },
      organizationScope: {
        tenantWide: false,
        organizationIds: ['22222222-2222-4222-8222-222222222222'],
      },
    } as never;
    const org = '22222222-2222-4222-8222-222222222222';
    let code: string | undefined;
    try {
      await controller.dispatch(
        {
          id: '33333333-3333-4333-8333-333333333333',
          childId: '44444444-4444-4444-8444-444444444444',
        },
        { intent_id: 'dispatch-intent-1', organization_id: org },
        req,
      );
    } catch (error) {
      code = (error as { getResponse(): { code: string } }).getResponse().code;
    }
    // The leaf is in scope, but the deny-all resolver grants nothing: refused before any domain read.
    expect(code).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(prisma.alumni_event_thanks.findFirst).not.toHaveBeenCalled();
    let composeCode: string | undefined;
    try {
      await controller.compose(
        { id: '33333333-3333-4333-8333-333333333333' },
        { intent_id: 'compose-intent-1', organization_id: org } as never,
        req,
      );
    } catch (error) {
      composeCode = (error as { getResponse(): { code: string } }).getResponse()
        .code;
    }
    expect(composeCode).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  });

  it('FR-014 keeps the controller under the 150-line cap with logic in the helper', () => {
    const source = readFileSync(
      join(__dirname, 'alumni-event-thanks.controller.ts'),
      'utf8',
    );
    expect(source.split('\n').length).toBeLessThanOrEqual(150);
    expect(source).not.toMatch(
      /prisma\.\w+\.(create|update|findFirst|findMany)/,
    );
  });
});
