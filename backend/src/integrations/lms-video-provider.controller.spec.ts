/**
 * Feature 72 behaviour tests for FR-001 / US-72.1 (provider approval gate):
 * GET /integrations/video/profile, its capability guard and the profile
 * service. Written to run under Jest; not run by the coder (owner order).
 */
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { VIDEO_APPROVAL_INPUTS } from '../common/graph-lms-video-provider-policy-helper';
import {
  LMS_VIDEO_PROVIDER_GRANTS,
  LMS_VIDEO_PROVIDER_OPERATIONS as OPS,
  LMS_VIDEO_RELEASE_PROFILE_LISTED,
} from '../common/capabilities/lms-video-provider.capabilities';
import { LmsVideoProviderController } from './lms-video-provider.controller';
import {
  LMS_VIDEO_CAPABILITY_KEY,
  LmsVideoCapabilityGuard,
  admitLmsVideoCapability,
  type LmsVideoActor,
  type LmsVideoRequest,
} from './lms-video-provider.helper';
import { LmsVideoProviderProfileService } from './lms-video-provider-profile.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ORG_B = '33333333-3333-4333-8333-333333333333';
const USER = '44444444-4444-4444-8444-444444444444';

const actor: LmsVideoActor = {
  userId: USER,
  tenantId: TENANT,
  organizationId: ORG,
  operation: OPS.PROFILE_READ,
};

function fullRow(operation: string) {
  return {
    operation,
    provider_ref: 'prov_ref_0001',
    account_ref: 'acct_ref_0001',
    country_code: 'KE',
    age_policy_ref: 'age_ref_0001',
    privacy_evidence_ref: 'priv_ref_0001',
    accessibility_evidence_ref: 'a11y_ref_0001',
    custody_ref: 'cust_ref_0001',
    webhook_reconciliation_ref: 'hook_ref_0001',
    outage_ref: 'outg_ref_0001',
    residency_retention_ref: 'resd_ref_0001',
    cost_owner_ref: 'cost_ref_0001',
    kill_switch_ref: 'kill_ref_0001',
    kill_switch_tripped: false,
    // A forged column claiming release approval must be ignored.
    release_profile_lists_operation: true,
  };
}

function makePrisma(profileRows: unknown[] = [], roleRows: unknown[] = []) {
  return {
    lms_video_provider_profiles: {
      findMany: jest.fn().mockResolvedValue(profileRows),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
  };
}

function req(
  query: Record<string, string> = {},
  tenant: string | undefined = TENANT,
) {
  return {
    user: { sub: USER, tenant_id: tenant },
    query,
  } as unknown as LmsVideoRequest;
}

function context(request: LmsVideoRequest): ExecutionContext {
  return {
    getHandler: () => LmsVideoProviderController.prototype.profile,
    getClass: () => LmsVideoProviderController,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

async function expectCode(promise: Promise<unknown>, code: ErrorCode) {
  await expect(promise).rejects.toBeInstanceOf(DomainException);
  await promise.catch((error: DomainException) =>
    expect(error.code).toBe(code),
  );
}

describe('FR-001 / US-72.1 video provider approval gate', () => {
  describe('profile service (BP-BLUEPRINT-0663-AC-001)', () => {
    it('US-72.1: a missing evidence row leaves every operation disabled with every input missing', async () => {
      const prisma = makePrisma([]);
      const view = await new LmsVideoProviderProfileService(
        prisma as never,
      ).readProfile(actor);
      expect(view.operations.map((o) => o.operation)).toEqual([
        'schedule',
        'join',
        'record',
      ]);
      for (const op of view.operations) {
        expect(op.enabled).toBe(false);
        expect(op.evidence_recorded).toBe(false);
        expect(op.missing).toEqual([...VIDEO_APPROVAL_INPUTS]);
        expect(op.present).toEqual([]);
      }
    });

    it('FR-001: complete evidence still enables nothing because the first-school release profile lists no video operation', async () => {
      expect(LMS_VIDEO_RELEASE_PROFILE_LISTED.size).toBe(0);
      const prisma = makePrisma(['schedule', 'join', 'record'].map(fullRow));
      const view = await new LmsVideoProviderProfileService(
        prisma as never,
      ).readProfile(actor);
      for (const op of view.operations) {
        expect(op.enabled).toBe(false);
        expect(op.evidence_recorded).toBe(true);
        expect(op.release_profile_listed).toBe(false);
        expect(op.missing).toEqual(['release_profile']);
        expect(op.present).toHaveLength(VIDEO_APPROVAL_INPUTS.length - 1);
      }
    });

    it('US-72.1: each omitted input is named for its own operation only', async () => {
      const partial = {
        ...fullRow('join'),
        privacy_evidence_ref: null,
        cost_owner_ref: '',
      };
      const prisma = makePrisma([fullRow('schedule'), partial]);
      const view = await new LmsVideoProviderProfileService(
        prisma as never,
      ).readProfile(actor);
      const join = view.operations.find((o) => o.operation === 'join');
      const record = view.operations.find((o) => o.operation === 'record');
      expect(join?.missing).toEqual([
        'release_profile',
        'privacy',
        'cost_owner',
      ]);
      expect(record?.missing).toEqual([...VIDEO_APPROVAL_INPUTS]);
    });

    it('FR-001: the read carries explicit tenant and school predicates and is bounded', async () => {
      const prisma = makePrisma([]);
      await new LmsVideoProviderProfileService(prisma as never).readProfile(
        actor,
      );
      const args = prisma.lms_video_provider_profiles.findMany.mock.calls[0][0];
      expect(args.where.tenant_id).toBe(TENANT);
      expect(args.where.organization_id).toBe(ORG);
      expect(args.take).toBe(3);
      // Evidence references are never projected beyond the verdict.
      expect(args.select).not.toHaveProperty('updated_by');
    });

    it('FR-001: the response never echoes evidence references', async () => {
      const prisma = makePrisma([fullRow('schedule')]);
      const view = await new LmsVideoProviderProfileService(
        prisma as never,
      ).readProfile(actor);
      expect(JSON.stringify(view)).not.toContain('prov_ref_0001');
      expect(JSON.stringify(view)).not.toContain('acct_ref_0001');
    });
  });

  describe('capability guard (deny-by-default, OWNER-GRANT-001 undecided)', () => {
    it('US-72.1: every feature-72 capability has an empty grant list', () => {
      expect(Object.values(LMS_VIDEO_PROVIDER_GRANTS).length).toBeGreaterThan(
        0,
      );
      for (const roles of Object.values(LMS_VIDEO_PROVIDER_GRANTS)) {
        expect(roles).toEqual([]);
      }
    });

    it('US-72.1: an admin role in the school is still denied the profile read', async () => {
      const prisma = makePrisma([], [{ role: 'admin', organization_id: ORG }]);
      const guard = new LmsVideoCapabilityGuard(
        new Reflector(),
        prisma as never,
      );
      await expectCode(
        guard.canActivate(context(req())),
        ErrorCode.LMS_VIDEO_CAPABILITY_NOT_GRANTED,
      );
      expect(
        prisma.lms_video_provider_profiles.findMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-001: a caller with no tenant is denied before any read', async () => {
      const prisma = makePrisma();
      await expectCode(
        // An explicit `undefined` argument would fall back to req()'s default
        // tenant, so the tenant-less principal is built directly.
        admitLmsVideoCapability(
          prisma as never,
          { user: { sub: USER }, query: {} } as unknown as LmsVideoRequest,
          OPS.PROFILE_READ,
        ),
        ErrorCode.LMS_VIDEO_CAPABILITY_NOT_GRANTED,
      );
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    });

    it('FR-001: a school the caller holds no role in answers the same denial (no existence leak)', async () => {
      const prisma = makePrisma([], []);
      await expectCode(
        admitLmsVideoCapability(
          prisma as never,
          req({ organization_id: ORG_B }),
          OPS.PROFILE_READ,
        ),
        ErrorCode.LMS_VIDEO_CAPABILITY_NOT_GRANTED,
      );
      const where = prisma.user_roles.findMany.mock.calls[0][0].where;
      expect(where).toEqual({
        user_id: USER,
        tenant_id: TENANT,
        organization_id: ORG_B,
      });
    });

    it('FR-001: several schools without organization_id is a validation error, and a bad id is rejected', async () => {
      const prisma = makePrisma(
        [],
        [
          { role: 'admin', organization_id: ORG },
          { role: 'admin', organization_id: ORG_B },
        ],
      );
      await expectCode(
        admitLmsVideoCapability(prisma as never, req(), OPS.PROFILE_READ),
        ErrorCode.VALIDATION_FIELD_REQUIRED,
      );
      await expectCode(
        admitLmsVideoCapability(
          prisma as never,
          req({ organization_id: 'not-a-uuid' }),
          OPS.PROFILE_READ,
        ),
        ErrorCode.VALIDATION_FIELD_INVALID,
      );
    });
  });

  describe('controller surface', () => {
    it('US-72.1: exposes only GET /integrations/video/profile and no enable endpoint', () => {
      expect(
        Reflect.getMetadata(PATH_METADATA, LmsVideoProviderController),
      ).toBe('integrations/video');
      const methods = Object.getOwnPropertyNames(
        LmsVideoProviderController.prototype,
      ).filter((name) => name !== 'constructor');
      expect(methods).toEqual(['profile']);
      const handler = LmsVideoProviderController.prototype.profile;
      expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe('profile');
      expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(0); // RequestMethod.GET
      expect(Reflect.getMetadata(LMS_VIDEO_CAPABILITY_KEY, handler)).toBe(
        OPS.PROFILE_READ,
      );
    });

    it('FR-001: returns the service view for the admitted actor only', async () => {
      const service = {
        readProfile: jest
          .fn()
          .mockResolvedValue({ organization_id: ORG, operations: [] }),
      };
      const controller = new LmsVideoProviderController(service as never);
      const request = req();
      request.lmsVideoActor = actor;
      await expect(controller.profile(request, {})).resolves.toEqual({
        organization_id: ORG,
        operations: [],
      });
      expect(service.readProfile).toHaveBeenCalledWith(actor);
      await expectCode(
        controller.profile(req(), {}),
        ErrorCode.LMS_VIDEO_CAPABILITY_NOT_GRANTED,
      );
    });
  });
});
