import { authenticatedRequestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { IntegrationsManagementController } from './integrations-management.controller';
import { IntegrationsManagementService } from './integrations-management.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  VIDEO_APPROVAL_INPUTS,
  VIDEO_OPERATIONS,
} from '../common/graph-lms-video-provider-policy-helper';
import { LMS_VIDEO_PROVIDER_OPERATIONS as V72_OPS } from '../common/capabilities/lms-video-provider.capabilities';
import { LmsVideoProviderController } from './lms-video-provider.controller';
import { LmsVideoProviderProfileService } from './lms-video-provider-profile.service';
import { LmsVideoCapabilityGuard, type LmsVideoRequest } from './lms-video-provider.helper';
import { LmsVideoLessonsController } from '../lms/video/lms-video-lessons.controller';
import { LmsVideoOperationGuard } from '../lms/video/lms-video-lessons.helper';
import {
  NoAdmittedRecordingOperation,
  NoVideoRecordingCapabilityGrants,
  VideoRecordingAuthority,
} from '../lms/video-recording/video-recording-authority.helper';
import { VideoRecordingService } from '../lms/video-recording/video-recording.service';

describe('IntegrationsManagementController', () => {
  let controller: IntegrationsManagementController;
  let prisma: any;

  const req: any = { user: { tenant_id: 't1', sub: 'u1' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IntegrationsManagementController],
      providers: [
        IntegrationsManagementService,
        {
          provide: PrismaService,
          useValue: {
            integration_settings: {
              findMany: jest.fn(),
              findFirst: jest.fn(),
              update: jest.fn(),
              create: jest.fn(),
            },
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(IntegrationsManagementController);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('list', () => {
    it('lists tenant integrations scoped by tenant', async () => {
      prisma.integration_settings.findMany.mockResolvedValue([{ id: 'i1' }]);
      const result = await controller.list(req);
      expect(prisma.integration_settings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't1' } }),
      );
      expect(result).toEqual([{ id: 'i1' }]);
    });

    it('refuses with 403 when the tenant is absent', async () => {
      prisma.integration_settings.findMany.mockResolvedValue([]);
      await expect(async () =>
        controller.list(authenticatedRequestFixture({})),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findMany).not.toHaveBeenCalled();
    });
  });

  describe('getByProvider', () => {
    it('returns the provider row for the tenant', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i1',
        provider: 'microsoft_teams',
      });
      const result = await controller.getByProvider('microsoft_teams', req);
      expect(prisma.integration_settings.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1', provider: 'microsoft_teams' },
        }),
      );
      expect(result).toEqual({ id: 'i1', provider: 'microsoft_teams' });
    });

    it('returns null when not connected', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      const result = await controller.getByProvider('microsoft_teams', req);
      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('updates a tenant-owned integration', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i1',
        tenant_id: 't1',
      });
      prisma.integration_settings.update.mockResolvedValue({
        id: 'i1',
        is_active: false,
      });
      const result = await controller.update('i1', { is_active: false }, req);
      expect(prisma.integration_settings.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'i1' },
          data: expect.objectContaining({ is_active: false }),
        }),
      );
      expect(result).toEqual({ id: 'i1', is_active: false });
    });

    it('throws 404 when integration not in caller tenant', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      await expect(
        controller.update('i1', { is_active: true }, req),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.integration_settings.update).not.toHaveBeenCalled();
    });

    it('omits is_active from update data when undefined', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i1',
        tenant_id: 't1',
      });
      prisma.integration_settings.update.mockResolvedValue({ id: 'i1' });
      await controller.update('i1', {}, req);
      const callArg = prisma.integration_settings.update.mock.calls[0][0];
      expect(callArg.data).not.toHaveProperty('is_active');
    });
  });

  describe('syncGoogleClassroom', () => {
    it('updates an existing classroom integration row', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({ id: 'i1' });
      prisma.integration_settings.update.mockResolvedValue({});
      const result = await controller.syncGoogleClassroom(
        { courses: [{}, {}] },
        req,
      );
      expect(prisma.integration_settings.update).toHaveBeenCalled();
      expect(prisma.integration_settings.create).not.toHaveBeenCalled();
      expect(result.synced).toBe(2);
    });

    it('creates the classroom integration row on first sync', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      prisma.integration_settings.create.mockResolvedValue({});
      const result = await controller.syncGoogleClassroom({ courses: [] }, req);
      expect(prisma.integration_settings.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 't1',
            provider: 'google_classroom',
            integration_type: 'lms',
            is_active: true,
          }),
        }),
      );
      expect(result.synced).toBe(0);
    });

    it('defaults the synced count to 0 when courses is absent (?. ?? branch)', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({ id: 'i1' });
      prisma.integration_settings.update.mockResolvedValue({});
      const result = await controller.syncGoogleClassroom({} as any, req);
      expect(result.synced).toBe(0);
    });
  });

  // =========================================================================
  // Branch coverage — req.user absent on every handler (refused with 403)
  // =========================================================================
  describe('tenant refusal when req.user is undefined', () => {
    it('getByProvider refuses with 403 when the tenant is absent', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      await expect(async () =>
        controller.getByProvider(
          'microsoft_teams',
          authenticatedRequestFixture({}),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findFirst).not.toHaveBeenCalled();
    });

    it('update refuses with 403 when the tenant is absent', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      await expect(async () =>
        controller.update(
          'i1',
          { is_active: true },
          authenticatedRequestFixture({}),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findFirst).not.toHaveBeenCalled();
    });

    it('syncGoogleClassroom refuses with 403 when the tenant is absent', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      prisma.integration_settings.create.mockResolvedValue({});
      await expect(async () =>
        controller.syncGoogleClassroom(
          { courses: [{}] },
          authenticatedRequestFixture({}),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findFirst).not.toHaveBeenCalled();
    });
  });
});

// ---------------------------------------------------------------------------
// Feature 72 (BPB-LMS-VIDEO-PROVIDER) D4 anchor, FR-001 / US-72.1: the joined
// journey from the HTTP guards through the profile view to the schedule, join
// and record entry points. Written, not run (owner order 2026-11-10).
// ---------------------------------------------------------------------------

const V72_TENANT = '11111111-1111-4111-8111-111111111111';
const V72_ORG = '22222222-2222-4222-8222-222222222222';
const V72_USER = '44444444-4444-4444-8444-444444444444';
const V72_LESSON = '55555555-5555-4555-8555-555555555555';

function v72Context(
  handler: unknown,
  klass: unknown,
  request: unknown,
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => klass,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

async function v72Code(run: () => unknown): Promise<string | undefined> {
  try {
    await run();
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    throw error;
  }
  return undefined;
}

describe('BPB-LMS-VIDEO-PROVIDER D4 joined journey', () => {
  it('BP-BLUEPRINT-0663-AC-001: Install a video SDK without current provider account, privacy or accessibility evidence', async () => {
    // Given a provider SDK is installed (the sandbox adapter) and the school
    // has a row naming a provider brand but no account, privacy or
    // accessibility evidence.
    const sdkOnlyRows = VIDEO_OPERATIONS.map((operation) => ({
      operation,
      provider_ref: 'Zoom',
      account_ref: null,
      country_code: 'KE',
      age_policy_ref: 'age_ref_0001',
      privacy_evidence_ref: null,
      accessibility_evidence_ref: null,
      custody_ref: 'cust_ref_0001',
      webhook_reconciliation_ref: 'hook_ref_0001',
      outage_ref: 'outg_ref_0001',
      residency_retention_ref: 'resd_ref_0001',
      cost_owner_ref: 'cost_ref_0001',
      kill_switch_ref: 'kill_ref_0001',
      kill_switch_tripped: false,
    }));
    const prisma = {
      lms_video_provider_profiles: { findMany: jest.fn().mockResolvedValue(sdkOnlyRows) },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          { role: 'admin', organization_id: V72_ORG },
          { role: 'teacher', organization_id: V72_ORG },
        ]),
      },
      lms_lessons: { findFirst: jest.fn() },
      lms_recordings: { create: jest.fn(), findFirst: jest.fn() },
    };

    // A school admin or teacher calling GET /integrations/video/profile is
    // denied by the deny-by-default capability guard before any evidence read.
    const request = {
      user: { sub: V72_USER, tenant_id: V72_TENANT },
      query: {},
    } as unknown as LmsVideoRequest;
    const guard = new LmsVideoCapabilityGuard(new Reflector(), prisma as never);
    expect(
      await v72Code(() =>
        guard.canActivate(
          v72Context(LmsVideoProviderController.prototype.profile, LmsVideoProviderController, request),
        ),
      ),
    ).toBe(ErrorCode.LMS_VIDEO_CAPABILITY_NOT_GRANTED);
    expect(prisma.lms_video_provider_profiles.findMany).not.toHaveBeenCalled();

    // An operator admitted for the profile read sees every operation disabled,
    // each naming its missing evidence; the brand fills none of it.
    const controller = new LmsVideoProviderController(
      new LmsVideoProviderProfileService(prisma as never),
    );
    request.lmsVideoActor = {
      userId: V72_USER,
      tenantId: V72_TENANT,
      organizationId: V72_ORG,
      operation: V72_OPS.PROFILE_READ,
    };
    const view = await controller.profile(request, {});
    expect(view.organization_id).toBe(V72_ORG);
    expect(view.operations.map((o) => o.operation)).toEqual([...VIDEO_OPERATIONS]);
    for (const op of view.operations) {
      expect(op.enabled).toBe(false);
      expect(op.missing).toEqual(['release_profile', 'account', 'privacy', 'accessibility']);
      expect(op.present).toEqual(
        VIDEO_APPROVAL_INPUTS.filter(
          (i) => !['release_profile', 'account', 'privacy', 'accessibility'].includes(i),
        ),
      );
    }
    expect(JSON.stringify(view)).not.toContain('Zoom');

    // When a teacher tries to schedule or join: the route denies before any
    // domain read because no signed release profile lists the operation.
    const operationGuard = new LmsVideoOperationGuard(new Reflector());
    for (const handler of [
      LmsVideoLessonsController.prototype.schedule,
      LmsVideoLessonsController.prototype.join,
    ]) {
      expect(
        await v72Code(() =>
          operationGuard.canActivate(v72Context(handler, LmsVideoLessonsController, { headers: {} })),
        ),
      ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    }

    // When a teacher tries to record: refused before any lesson read.
    const recordings = new VideoRecordingService(
      prisma as never,
      new VideoRecordingAuthority(
        new NoVideoRecordingCapabilityGrants(),
        new NoAdmittedRecordingOperation(),
      ),
    );
    expect(
      await v72Code(() =>
        recordings.start({ tenantId: V72_TENANT, actorId: V72_USER }, V72_LESSON, {
          intent_id: '66666666-6666-4666-8666-666666666666',
        }),
      ),
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(prisma.lms_lessons.findFirst).not.toHaveBeenCalled();
    expect(prisma.lms_recordings.create).not.toHaveBeenCalled();
  });
});
