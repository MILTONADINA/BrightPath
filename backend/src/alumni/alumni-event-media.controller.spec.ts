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
import { AlumniEventMediaController } from './alumni-event-media.controller';
import { UNCONFIGURED_EVENT_OPS_PORTS } from './alumni-event-ops.ports';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

/**
 * FR-012 / US-48.7 wiring: draft and publish routes are compiled, flag-gated
 * by `alumni.eventops.enabled`, documented, and deny by default.
 */
const proto = AlumniEventMediaController.prototype;
const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const MEDIA = '44444444-4444-4444-8444-444444444444';

describe('FR-012 US-48.7 AlumniEventMediaController wiring', () => {
  it('FR-012 exposes draft and publish under /alumni/events as POST routes', () => {
    expect(Reflect.getMetadata(PATH_METADATA, AlumniEventMediaController)).toBe(
      'alumni/events',
    );
    expect(Reflect.getMetadata(PATH_METADATA, proto.draft)).toBe(':id/media');
    expect(Reflect.getMetadata(PATH_METADATA, proto.publish)).toBe(
      ':id/media/:childId/publish',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, proto.draft)).toBe(
      RequestMethod.POST,
    );
    expect(Reflect.getMetadata(METHOD_METADATA, proto.publish)).toBe(
      RequestMethod.POST,
    );
  });

  it('FR-012 is guarded by auth, roles and the release guard and gated by alumni.eventops.enabled', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, AlumniEventMediaController),
    ).toEqual([SupabaseGuard, RolesGuard, AlumniOecReleaseGuard]);
    expect(
      Reflect.getMetadata(ALUMNI_OEC_FLAG_KEY, AlumniEventMediaController),
    ).toBe('alumni.eventops.enabled');
  });

  it('US-48.7 answers RELEASE.OPERATION.DISABLED before any domain read while the profile is unsigned', () => {
    const guard = new AlumniOecReleaseGuard(
      new Reflector(),
      UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS,
    );
    for (const handler of [proto.draft, proto.publish]) {
      let code: string | undefined;
      try {
        guard.canActivate({
          getHandler: () => handler,
          getClass: () => AlumniEventMediaController,
        } as never);
      } catch (error) {
        code = (error as { getResponse(): { code: string } }).getResponse()
          .code;
      }
      expect(code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    }
  });

  it('FR-012 documents a 2xx response type and the Idempotency-Key header on both routes', () => {
    for (const handler of [proto.draft, proto.publish]) {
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

  it('US-48.7 deny-by-default grants refuse publication without touching media rows', async () => {
    const prisma = {
      alumni_event_media_versions: {
        findFirst: jest.fn(async () => null),
        updateMany: jest.fn(),
      },
    };
    const audit = { logAwait: jest.fn(async () => undefined) };
    const grants = { capabilitiesFor: jest.fn(async () => new Set()) };
    const controller = new AlumniEventMediaController(
      prisma as never,
      audit as never,
      grants as never,
      UNCONFIGURED_EVENT_OPS_PORTS,
    );
    const req = {
      user: { sub: 'publisher-1', tenant_id: T },
      organizationScope: { tenantWide: true },
    } as never;
    let code: string | undefined;
    try {
      await controller.publish(
        { id: EVENT, childId: MEDIA },
        {
          intent_id: 'media-publish-0001',
          organization_id: ORG,
          version: 1,
          audience: 'ALUMNI_MEMBERS',
        },
        req,
      );
    } catch (error) {
      code = (error as { getResponse(): { code: string } }).getResponse().code;
    }
    expect([
      ErrorCode.RESOURCE_NOT_FOUND,
      ErrorCode.ALUMNI_CAPABILITY_MISSING,
    ]).toContain(code);
    expect(
      prisma.alumni_event_media_versions.updateMany,
    ).not.toHaveBeenCalled();
    let draftCode: string | undefined;
    try {
      await controller.draft(
        { id: EVENT },
        {
          intent_id: 'media-draft-0001',
          organization_id: ORG,
          caption: 'Hall',
        } as never,
        req,
      );
    } catch (error) {
      draftCode = (error as { getResponse(): { code: string } }).getResponse()
        .code;
    }
    expect(draftCode).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  });

  it('FR-012 keeps the controller under the 150-line cap with logic in the helper', () => {
    const source = readFileSync(
      join(__dirname, 'alumni-event-media.controller.ts'),
      'utf8',
    );
    expect(source.split('\n').length).toBeLessThanOrEqual(150);
    expect(source).not.toMatch(
      /prisma\.\w+\.(create|update|updateMany|findFirst|findMany)/,
    );
  });
});
