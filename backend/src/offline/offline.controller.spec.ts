import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsOfflineIdempotencyGuard } from '../lms/lms-offline-idempotency.guard';
import {
  LMS_OFFLINE_OPERATION_KEY,
  LmsOfflineProfileGuard,
} from '../lms/lms-offline-profile.guard';
import {
  LMS_OFFLINE_RATE_BUCKET_KEY,
  LmsOfflineRateLimitGuard,
} from '../lms/lms-offline-rate-limit.guard';
import { OfflineController } from './offline.controller';
import { assertOfflinePacksAdmitted } from './offline-boundaries.helper';

// Feature 27 FR-010: every pack route is disabled before any read while the
// compiled profile admits no offline journey (FIRST_SCHOOL_PORTAL_V1). The
// feature-69 school-grant cases below run with that admission opened; the
// real refusal is proven by the 'feature 27 FR-010' case.
jest.mock('./offline-boundaries.helper', () => ({
  ...jest.requireActual('./offline-boundaries.helper'),
  assertOfflinePacksAdmitted: jest.fn(),
}));
const realAssertOfflinePacksAdmitted = jest.requireActual<
  typeof import('./offline-boundaries.helper')
>('./offline-boundaries.helper').assertOfflinePacksAdmitted;

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const PACK = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';
const STAMP = { profile_id: 'FIXTURE_PROFILE', profile_generation: 1 };

describe('OfflineController (feature 69 legacy routes)', () => {
  let packs: {
    list: jest.Mock;
    create: jest.Mock;
    assertDownloadAdmitted: jest.Mock;
  };
  let gate: { assertSchoolGrant: jest.Mock; download: jest.Mock };
  let controller: OfflineController;
  const req = (tenant?: string | null) =>
    ({ user: { sub: ACTOR, tenant_id: tenant } }) as never;

  beforeEach(() => {
    packs = {
      list: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: PACK }),
      assertDownloadAdmitted: jest.fn().mockResolvedValue(STAMP),
    };
    gate = {
      assertSchoolGrant: jest.fn().mockResolvedValue(ORG),
      download: jest.fn().mockResolvedValue({ success: true }),
    };
    controller = new OfflineController(packs as never, gate as never);
  });

  it('fails closed with no tenant context and never reaches the service', async () => {
    await expect(
      controller.list(req(null), { organization_id: ORG }),
    ).rejects.toThrow(ForbiddenException);
    expect(gate.assertSchoolGrant).not.toHaveBeenCalled();
    expect(packs.list).not.toHaveBeenCalled();
  });

  it('lists one school only after the school grant check', async () => {
    const query = { organization_id: ORG, classId: PACK, limit: 10 };
    await controller.list(req(TENANT), query);
    expect(gate.assertSchoolGrant).toHaveBeenCalledWith(
      { tenantId: TENANT, actorId: ACTOR },
      ORG,
      'lms.offline.pack.list',
    );
    expect(packs.list).toHaveBeenCalledWith(TENANT, ORG, query, ACTOR);
  });

  it('does not list when the grant is refused', async () => {
    gate.assertSchoolGrant.mockRejectedValueOnce(new NotFoundException());
    await expect(
      controller.list(req(TENANT), { organization_id: ORG }),
    ).rejects.toThrow(NotFoundException);
    expect(packs.list).not.toHaveBeenCalled();
  });

  it('creates a pack under the gate-verified school, never the body tenant', async () => {
    const dto = { name: 'X', school_id: ORG, tenant_id: 'other' };
    await controller.create(req(TENANT), dto);
    expect(gate.assertSchoolGrant).toHaveBeenCalledWith(
      { tenantId: TENANT, actorId: ACTOR },
      ORG,
      'lms.offline.pack.create',
    );
    expect(packs.create).toHaveBeenCalledWith(TENANT, ORG, dto, ACTOR);
  });

  it('admits the feature-28 stamp, then delegates download to the lease-bound gate', async () => {
    const dto = { intent_id: INTENT, organization_id: ORG, device_id: 'd1' };
    await controller.download(req(TENANT), PACK, dto);
    expect(packs.assertDownloadAdmitted).toHaveBeenCalledWith(
      TENANT,
      ACTOR,
      PACK,
    );
    expect(gate.download).toHaveBeenCalledWith(
      { tenantId: TENANT, actorId: ACTOR },
      PACK,
      dto,
      STAMP,
    );
  });

  it('feature 27 FR-010: with no admitted offline journey every pack route is disabled before the grant check', async () => {
    (assertOfflinePacksAdmitted as jest.Mock).mockImplementation(
      realAssertOfflinePacksAdmitted,
    );
    try {
      await expect(
        controller.list(req(TENANT), { organization_id: ORG }),
      ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
      await expect(
        controller.create(req(TENANT), { name: 'X', school_id: ORG }),
      ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
      await expect(
        controller.download(req(TENANT), PACK, {
          intent_id: INTENT,
          organization_id: ORG,
          device_id: 'd1',
        }),
      ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    } finally {
      (assertOfflinePacksAdmitted as jest.Mock).mockReset();
    }
    expect(gate.assertSchoolGrant).not.toHaveBeenCalled();
    expect(packs.list).not.toHaveBeenCalled();
    expect(packs.create).not.toHaveBeenCalled();
    expect(packs.assertDownloadAdmitted).not.toHaveBeenCalled();
    expect(gate.download).not.toHaveBeenCalled();
  });

  it('PWA install is disabled and writes nothing', () => {
    try {
      controller.install({ device_info: { platform: 'android' } });
      throw new Error('expected a disabled-operation refusal');
    } catch (err) {
      expect(err).toBeInstanceOf(NotFoundException);
      expect((err as NotFoundException).getResponse()).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
    }
    expect(packs.create).not.toHaveBeenCalled();
    expect(gate.download).not.toHaveBeenCalled();
  });

  describe('guard metadata', () => {
    const reflector = new Reflector();
    const meta = <T>(key: string, method: keyof OfflineController) =>
      reflector.getAllAndOverride<T>(key, [
        OfflineController.prototype[method],
        OfflineController,
      ]);
    const handlerGuards = (method: keyof OfflineController) =>
      (Reflect.getMetadata(
        GUARDS_METADATA,
        OfflineController.prototype[method],
      ) ?? []) as unknown[];

    it('runs the LMS offline profile guard on the class', () => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        OfflineController,
      ) as unknown[];
      expect(guards).toContain(LmsOfflineProfileGuard);
    });

    it('declares a closed operation id on every route', () => {
      expect(meta(LMS_OFFLINE_OPERATION_KEY, 'list')).toBe(
        'lms.offline.pack.list',
      );
      expect(meta(LMS_OFFLINE_OPERATION_KEY, 'create')).toBe(
        'lms.offline.pack.create',
      );
      expect(meta(LMS_OFFLINE_OPERATION_KEY, 'download')).toBe(
        'lms.offline.pack.download',
      );
      expect(meta(LMS_OFFLINE_OPERATION_KEY, 'install')).toBe(
        'lms.pwa.install',
      );
    });

    it('draws download from the FR-012 NOT_PROVEN (route binding only; transfer reservation has no device-bound route yet) preload bucket with idempotency', () => {
      expect(meta(LMS_OFFLINE_RATE_BUCKET_KEY, 'download')).toBe('preload');
      expect(handlerGuards('download')).toEqual(
        expect.arrayContaining([
          LmsOfflineIdempotencyGuard,
          LmsOfflineRateLimitGuard,
        ]),
      );
      expect(handlerGuards('create')).toContain(LmsOfflineIdempotencyGuard);
    });

    it('keeps @SkipRoles off the class and the staff gate on create', () => {
      expect(reflector.get(SKIP_ROLES_KEY, OfflineController)).toBeUndefined();
      expect(meta(SKIP_ROLES_KEY, 'list')).toBe(true);
      expect(meta(SKIP_ROLES_KEY, 'download')).toBe(true);
      expect(meta(SKIP_ROLES_KEY, 'create')).toBeUndefined();
      expect(meta(ROLES_KEY, 'create')).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
        UserRole.TEACHER,
        UserRole.HOD,
      ]);
    });
  });
});
