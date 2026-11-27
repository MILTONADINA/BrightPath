import { authenticatedRequestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { IntegrationsManagementController } from './integrations-management.controller';
import { IntegrationsManagementService } from './integrations-management.service';
import { ProviderDecisionsService } from './provider-decisions.service';
import { ProviderCustodyAdmissionGuard } from './provider-custody-admission.guard';
import { OAUTH_RETURN_ROUTE } from './provider-custody.helper';
import { SyncClassroomDto } from './dto/sync-classroom.dto';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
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
import {
  LmsVideoCapabilityGuard,
  type LmsVideoRequest,
} from './lms-video-provider.helper';
import { LmsVideoLessonsController } from '../lms/video/lms-video-lessons.controller';
import { LmsVideoOperationGuard } from '../lms/video/lms-video-lessons.helper';
import {
  NoAdmittedRecordingOperation,
  NoVideoRecordingCapabilityGrants,
  VideoRecordingAuthority,
} from '../lms/video-recording/video-recording-authority.helper';
import { VideoRecordingService } from '../lms/video-recording/video-recording.service';

const FUTURE = '2027-11-12T00:00:00.000Z';

const evidence = (kinds: string[]) =>
  kinds.map((kind) => ({
    kind,
    digest: `sha256:${kind}`,
    environment: 'sandbox',
    valid_to: FUTURE,
    revoked: false,
  }));

const decisionRow = (o: Record<string, unknown>) => ({
  id: 'd-x',
  tenant_id: 't1',
  catalogue_operation_id: 'payments.collection',
  provider: 'mpesa',
  product_version: 'v1',
  country: 'KE',
  currency: 'KES',
  account_ref: 'acct-1',
  signing_key_ref: null,
  environment: 'sandbox',
  status: 'SANDBOX_VERIFIED',
  evidence_digest: 'sha256:decision',
  evidence: evidence(['account_contract', 'callback_contract']),
  required_evidence: ['account_contract', 'callback_contract'],
  admitted_purposes: [],
  valid_from: new Date('2026-01-01T00:00:00Z'),
  valid_to: null,
  created_at: new Date('2026-01-01T00:00:00Z'),
  ...o,
});

const CANDIDATE = {
  custody_status: 'CANDIDATE',
  candidate: true,
  advertised_operations: [],
  capabilities: [],
};

/** Apply a Prisma `select` to a stored row, as the database would. */
const pick = (row: Record<string, unknown>, select?: Record<string, true>) =>
  select
    ? Object.fromEntries(Object.keys(select).map((k) => [k, row[k]]))
    : row;
import {
  classifyAttempt,
  isRedirectStatus,
  statusClass,
} from '../common/graph-provider-webhook-delivery-policy-helper';
import {
  assertPublicDestination,
  runVerificationCeremony,
} from './integrations-webhooks-ceremony.helper';
import {
  pinnedLookup,
  resolveAndVet,
} from '../queues/provider-webhook-delivery.helper';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import { budgetCounterStore } from '../common/abuse-budget/abuse-budget.spec-helper';
import { ProductionSignalService } from '../audit/production-signal.service';
import { ProviderCallbackController } from './provider-callback.controller';
import {
  callbackHarness,
  callbackOutcome,
  PAYMENT_OP,
  RESEND_OP,
  signPayment,
  signResend,
} from './provider-callback.spec-helper';

describe('IntegrationsManagementController', () => {
  let controller: IntegrationsManagementController;
  let service: IntegrationsManagementService;
  let prisma: any;
  let decisionRows: Array<Record<string, unknown>>;

  const req: any = { user: { tenant_id: 't1', sub: 'u1' } };

  beforeEach(async () => {
    decisionRows = [];
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IntegrationsManagementController],
      providers: [
        IntegrationsManagementService,
        ProviderDecisionsService,
        {
          provide: PrismaService,
          useValue: {
            integration_settings: {
              findMany: jest.fn(),
              findFirst: jest.fn(),
              update: jest.fn(),
              create: jest.fn(),
            },
            integration_provider_decisions: {
              findMany: jest.fn(async ({ where }: any) => {
                const providers: string[] = where.AND
                  ? where.AND[1].provider.in
                  : [where.provider];
                return decisionRows.filter((r) =>
                  providers.includes(r.provider as string),
                );
              }),
              updateMany: jest.fn(async ({ where }: any) => ({
                count: where.id.in.length,
              })),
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
    service = module.get(IntegrationsManagementService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('list', () => {
    it('lists tenant integrations scoped by tenant', async () => {
      prisma.integration_settings.findMany.mockResolvedValue([
        { id: 'i1', provider: 'zoom' },
      ]);
      const result = await controller.list(req);
      expect(prisma.integration_settings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't1' }, take: 100 }),
      );
      expect(result).toEqual([{ id: 'i1', provider: 'zoom', ...CANDIDATE }]);
    });

    it('refuses with 403 when the tenant is absent', async () => {
      prisma.integration_settings.findMany.mockResolvedValue([]);
      await expect(async () =>
        controller.list(authenticatedRequestFixture({})),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findMany).not.toHaveBeenCalled();
    });

    // FR-019 / US-73.5 (BP-BLUEPRINT-0441-AC-001), D4 anchor.
    it('list marks an unevidenced provider as candidate', async () => {
      decisionRows = [
        decisionRow({
          id: 'd-sms',
          catalogue_operation_id: 'messaging.sms.send',
          provider: 'africas_talking',
          currency: null,
          evidence: evidence(['account_contract', 'pricing']),
          required_evidence: ['account_contract', 'pricing'],
          admitted_purposes: ['attendance_alert'],
        }),
      ];
      prisma.integration_settings.findMany.mockResolvedValue([
        // Switched on in settings, but no decision or contract exists.
        { id: 'i-zoom', provider: 'zoom', is_active: true },
        { id: 'i-sms', provider: 'africas_talking', is_active: false },
      ]);

      const [zoom, sms] = await controller.list(req);

      expect(zoom).toEqual({
        id: 'i-zoom',
        provider: 'zoom',
        is_active: true,
        ...CANDIDATE,
      });
      expect(sms).toMatchObject({
        provider: 'africas_talking',
        candidate: false,
        custody_status: 'SANDBOX',
        // Nothing is advertised until a capability is ENABLED (ADR-007).
        advertised_operations: [],
      });
      expect(
        prisma.integration_provider_decisions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              { OR: [{ tenant_id: 't1' }, { tenant_id: null }] },
              { provider: { in: ['zoom', 'africas_talking'] } },
            ],
          },
        }),
      );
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
      // FR-019/FR-021: a row with no current decision projects CANDIDATE.
      expect(result).toEqual({
        id: 'i1',
        provider: 'microsoft_teams',
        ...CANDIDATE,
      });
    });

    it('returns null when not connected', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      const result = await controller.getByProvider('microsoft_teams', req);
      expect(result).toBeNull();
    });
  });

  describe('OAuth callback', () => {
    // US-73.1 (BP-BLUEPRINT-0444-AC-001), D4 anchor.
    it('OAuth callback returns no reusable provider token to browser JavaScript', async () => {
      // The row as stored after a completed backend-owned OAuth callback.
      const stored = {
        id: 'i1',
        tenant_id: 't1',
        integration_type: 'lms',
        provider: 'google_classroom',
        is_active: false,
        config_encrypted: 'iv:CONFIG-CIPHERTEXT',
        oauth_token_encrypted: 'iv:TOKEN-CIPHERTEXT',
        oauth_status: 'CONNECTED',
        oauth_account_ref: 'acct-g',
        token_version: 3,
        last_synced_at: null,
        created_at: null,
        updated_at: null,
      };
      prisma.integration_settings.findMany.mockImplementation(
        async ({ select }: any) => [pick(stored, select)],
      );
      prisma.integration_settings.findFirst.mockImplementation(
        async ({ select }: any) => pick(stored, select),
      );

      const listed = await controller.list(req);
      const one = await controller.getByProvider('google_classroom', req);

      for (const call of [
        prisma.integration_settings.findMany.mock.calls[0][0],
        prisma.integration_settings.findFirst.mock.calls[0][0],
      ]) {
        expect(call.select).toBeDefined();
        expect(call.select).not.toHaveProperty('oauth_token_encrypted');
        expect(call.select).not.toHaveProperty('config_encrypted');
      }
      const body = JSON.stringify([listed, one]);
      expect(body).not.toContain('TOKEN-CIPHERTEXT');
      expect(body).not.toContain('CONFIG-CIPHERTEXT');
      expect(body).not.toMatch(/access_token|refresh_token|id_token/);
      // The callback redirects to a fixed route; nothing rides in the URL.
      expect(OAUTH_RETURN_ROUTE).toBe('/settings/integrations');
    });
  });

  describe('update', () => {
    it('updates a tenant-owned integration', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i1',
        provider: 'zoom',
      });
      prisma.integration_settings.update.mockResolvedValue({
        id: 'i1',
        provider: 'zoom',
        is_active: false,
      });
      const result = await controller.update('i1', { is_active: false }, req);
      expect(prisma.integration_settings.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'i1', tenant_id: 't1' },
          data: expect.objectContaining({ is_active: false }),
        }),
      );
      expect(result).toEqual({
        id: 'i1',
        provider: 'zoom',
        is_active: false,
        ...CANDIDATE,
      });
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
        provider: 'zoom',
      });
      prisma.integration_settings.update.mockResolvedValue({
        id: 'i1',
        provider: 'zoom',
      });
      await controller.update('i1', {}, req);
      const callArg = prisma.integration_settings.update.mock.calls[0][0];
      expect(callArg.data).not.toHaveProperty('is_active');
    });

    // FR-017 (BP-BLUEPRINT-0289-R02-AC-001), D4 anchor.
    it('update refuses to enable SMS with an unsupported purpose', async () => {
      decisionRows = [
        decisionRow({
          id: 'd-sms',
          catalogue_operation_id: 'messaging.sms.send',
          provider: 'africas_talking',
          currency: null,
          evidence: evidence(['account_contract', 'pricing']),
          required_evidence: ['account_contract', 'pricing'],
          admitted_purposes: ['attendance_alert'],
        }),
      ];
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i-sms',
        integration_type: 'sms',
        provider: 'africas_talking',
      });
      prisma.integration_settings.update.mockResolvedValue({
        id: 'i-sms',
        integration_type: 'sms',
        provider: 'africas_talking',
        is_active: true,
      });

      await expect(
        controller.update(
          'i-sms',
          { is_active: true, purpose: 'marketing' },
          req,
        ),
      ).rejects.toMatchObject({
        code: 'PROVIDER.OPERATION.NOT_ADMITTED',
        details: { reason: 'purpose_not_admitted' },
      });
      // No purpose at all is refused the same way (fail-closed).
      await expect(
        controller.update('i-sms', { is_active: true }, req),
      ).rejects.toMatchObject({
        details: { reason: 'purpose_not_admitted' },
      });
      expect(prisma.integration_settings.update).not.toHaveBeenCalled();

      // Positive control: the admitted purpose may enable the channel.
      await expect(
        controller.update(
          'i-sms',
          { is_active: true, purpose: 'attendance_alert' },
          req,
        ),
      ).resolves.toMatchObject({ is_active: true, custody_status: 'SANDBOX' });
    });

    // FR-020 (BP-BLUEPRINT-0442-AC-001), D4 anchor.
    it('update returns a revalidation-required state after a provider change', async () => {
      decisionRows = [decisionRow({ id: 'd-mpesa', account_ref: 'acct-1' })];
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i-mpesa',
        integration_type: 'payment',
        provider: 'mpesa',
        is_active: true,
      });

      // Enabling while declaring the change is refused before any write.
      await expect(
        controller.update(
          'i-mpesa',
          { is_active: true, binding_change: { account_ref: 'acct-2' } },
          req,
        ),
      ).rejects.toMatchObject({ code: 'PROVIDER.EVIDENCE.STALE' });
      expect(
        prisma.integration_provider_decisions.updateMany,
      ).not.toHaveBeenCalled();

      const result = await controller.update(
        'i-mpesa',
        { binding_change: { account_ref: 'acct-2' } },
        req,
      );

      expect(
        prisma.integration_provider_decisions.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 't1',
            id: { in: ['d-mpesa'] },
          }),
          data: expect.objectContaining({ status: 'INVALIDATED' }),
        }),
      );
      expect(result).toMatchObject({
        id: 'i-mpesa',
        custody_status: 'NEEDS_REVALIDATION',
        revalidation_required: true,
        invalidated_decisions: 1,
      });
      expect(prisma.integration_settings.update).not.toHaveBeenCalled();
    });
  });

  describe('syncGoogleClassroom', () => {
    // US-73.2 (BP-BLUEPRINT-0445-AC-001), D3 anchor.
    it('syncs with the server-held token and ignores browser-forwarded provider payloads', async () => {
      const spy = jest.spyOn(service, 'syncGoogleClassroom');
      const forwarded = {
        courses: [{ id: 'c1', name: 'Forged course' }],
        access_token: 'ya29.browser-token',
      };

      await expect(
        controller.syncGoogleClassroom(forwarded as any, req),
      ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });

      // Only the JWT tenant reaches the service; the body never does.
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0]).toEqual(['t1']);
      expect(prisma.integration_settings.update).not.toHaveBeenCalled();
      expect(prisma.integration_settings.create).not.toHaveBeenCalled();

      // The DTO declares no field, so the forwarded payload is not accepted.
      const errors = await validate(
        plainToInstance(SyncClassroomDto, forwarded),
        { whitelist: true, forbidNonWhitelisted: true },
      );
      expect(errors.map((e) => e.property).sort()).toEqual([
        'access_token',
        'courses',
      ]);
    });
  });

  describe('direct invocation', () => {
    // FR-015 (BP-BLUEPRINT-0019-R01-AC-001), D4 anchor.
    it('denies direct invocation of an unapproved operation', () => {
      const handler = IntegrationsManagementController.prototype
        .syncGoogleClassroom as unknown as object;
      const guards: unknown[] =
        Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
      expect(guards).toContain(ProviderCustodyAdmissionGuard);

      const guard = new ProviderCustodyAdmissionGuard(new Reflector());
      const context: any = {
        getHandler: () => handler,
        getClass: () => IntegrationsManagementController,
      };
      expect(() => guard.canActivate(context)).toThrow(
        expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
      );
    });

    it('refuses to enable a candidate integration; disabling stays allowed', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i1',
        provider: 'mpesa',
      });
      await expect(
        controller.update('i1', { is_active: true }, req),
      ).rejects.toMatchObject({
        code: 'PROVIDER.OPERATION.NOT_ADMITTED',
        details: { reason: 'candidate_only' },
      });
      expect(prisma.integration_settings.update).not.toHaveBeenCalled();

      prisma.integration_settings.update.mockResolvedValue({
        id: 'i1',
        provider: 'mpesa',
        is_active: false,
      });
      await expect(
        controller.update('i1', { is_active: false }, req),
      ).resolves.toMatchObject({ is_active: false });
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
      await expect(async () =>
        controller.syncGoogleClassroom({}, authenticatedRequestFixture({})),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findFirst).not.toHaveBeenCalled();
    });
  });

  // Feature 76 US-76.1 (BP-BLUEPRINT-0459-AC-001, D4 anchor): the webhook
  // registration/verification ceremony connects only to the address vetted
  // for this attempt, never follows a redirect, and denies a metadata address.
  it('webhook destination redirect is not followed and a metadata address at dispatch is denied', async () => {
    const url = 'https://hooks.example.org/in?token=private';
    const secret = `bpwhsec_${Buffer.alloc(32, 3).toString('base64')}`;
    const now = new Date('2026-11-10T00:00:00Z');
    const publicResolver = jest.fn(async () => [
      { address: '93.184.216.34', family: 4 },
    ]);
    const metadataResolver = jest.fn(async () => [
      { address: '169.254.169.254', family: 4 },
    ]);

    // Redirect: the destination answers 302; exactly one pinned POST is made
    // and the Location is never followed; the ceremony fails by class only.
    const redirectPost = jest.fn(async () => ({
      kind: 'response' as const,
      status: 302,
      body: '',
    }));
    const redirected = await runVerificationCeremony({
      url,
      subscriptionId: 'sub-1',
      challengeToken: 'challenge-1',
      secret,
      resolver: publicResolver,
      post: redirectPost,
      now,
    });
    expect(redirected).toEqual({ verified: false, reasonClass: '3xx' });
    expect(redirectPost).toHaveBeenCalledTimes(1);
    const sent = (
      redirectPost.mock.calls[0] as unknown as [Record<string, unknown>]
    )[0];
    expect(sent.vettedAddress).toBe('93.184.216.34');
    expect(sent.family).toBe(4);
    expect(isRedirectStatus(302)).toBe(true);
    expect(classifyAttempt({ kind: 'response', status: 302 })).toBe('STOP');
    expect(statusClass({ kind: 'response', status: 302 })).toBe('3xx');

    // The pinned lookup answers only the vetted address, whatever name the
    // HTTP client asks for, so the socket cannot re-resolve to another host.
    const lookup = pinnedLookup('93.184.216.34', 4);
    const answered = jest.fn();
    (lookup as unknown as (h: string, o: object, cb: jest.Mock) => void)(
      'metadata.google.internal',
      {},
      answered,
    );
    expect(answered).toHaveBeenCalledWith(null, '93.184.216.34', 4);

    // Metadata at dispatch: the name now resolves to the cloud metadata
    // address; no connection is attempted and the reason is a class.
    const metadataPost = jest.fn();
    const denied = await runVerificationCeremony({
      url,
      subscriptionId: 'sub-1',
      challengeToken: 'challenge-1',
      secret,
      resolver: metadataResolver,
      post: metadataPost,
      now,
    });
    expect(denied).toEqual({
      verified: false,
      reasonClass: 'non_public_address',
    });
    expect(metadataPost).not.toHaveBeenCalled();

    // A destination vetted public earlier that rebinds is classed `rebinding`.
    await expect(resolveAndVet(url, metadataResolver, true)).resolves.toEqual({
      allow: false,
      reason: 'rebinding',
    });

    // Registration refuses a metadata destination, by name or by literal,
    // with the registered code and no reason echoed.
    await expect(
      assertPublicDestination(url, metadataResolver),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      assertPublicDestination(
        'https://169.254.169.254/latest/meta-data',
        publicResolver,
      ),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      assertPublicDestination(url, publicResolver),
    ).resolves.toBeUndefined();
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
      lms_video_provider_profiles: {
        findMany: jest.fn().mockResolvedValue(sdkOnlyRows),
      },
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
          v72Context(
            LmsVideoProviderController.prototype.profile,
            LmsVideoProviderController,
            request,
          ),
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
    expect(view.operations.map((o) => o.operation)).toEqual([
      ...VIDEO_OPERATIONS,
    ]);
    for (const op of view.operations) {
      expect(op.enabled).toBe(false);
      expect(op.missing).toEqual([
        'release_profile',
        'account',
        'privacy',
        'accessibility',
      ]);
      expect(op.present).toEqual(
        VIDEO_APPROVAL_INPUTS.filter(
          (i) =>
            ![
              'release_profile',
              'account',
              'privacy',
              'accessibility',
            ].includes(i),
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
          operationGuard.canActivate(
            v72Context(handler, LmsVideoLessonsController, { headers: {} }),
          ),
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
        recordings.start(
          { tenantId: V72_TENANT, actorId: V72_USER },
          V72_LESSON,
          {
            intent_id: '66666666-6666-4666-8666-666666666666',
          },
        ),
      ),
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(prisma.lms_lessons.findFirst).not.toHaveBeenCalled();
    expect(prisma.lms_recordings.create).not.toHaveBeenCalled();
  });
});

describe('BPB-API-PROVIDER-OBSERVABILITY journey', () => {
  it('BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001 a crash before the durable receipt gives no success acknowledgement and a retry after it observes the same event', async () => {
    for (const op of [PAYMENT_OP, RESEND_OP]) {
      const { db, key, service } = callbackHarness(op);
      const budgets = new AbuseBudgetService(
        budgetCounterStore().prisma as never,
        new ProductionSignalService(),
      );
      const intake = new ProviderCallbackController(service, budgets);
      const body =
        op === PAYMENT_OP
          ? '{"status":"settled","reference":"R-21"}'
          : '{"type":"email.bounced","created_at":"2026-11-12"}';
      const nowSec = () => Math.floor(Date.now() / 1000);
      const deliver = (ts: number) =>
        op === PAYMENT_OP
          ? signPayment(key.secret, body, { ts })
          : signResend(key.secret, body, { ts });
      const send = (signed: ReturnType<typeof deliver>) => {
        const statuses: number[] = [];
        const res = {
          status: (code: number) => {
            statuses.push(code);
            return res;
          },
        };
        const call = intake.receive(
          { providerOperation: op },
          {
            ip: '198.51.100.60',
            body: signed.rawBody,
            headers: signed.headers,
          } as never,
          res as never,
        );
        return { call, statuses };
      };

      // Crash before the durable receipt commits: no success acknowledgement.
      db.failNextTransaction = true;
      const crashed = send(deliver(nowSec()));
      expect(await callbackOutcome(crashed.call)).toBe(
        ErrorCode.PROVIDER_CALLBACK_UNAVAILABLE,
      );
      expect(crashed.statuses).not.toContain(200);
      expect(db.receipts).toHaveLength(0);

      // The provider retries: the receipt commits, then the ack is sent.
      const firstTry = send(deliver(nowSec()));
      const first = await firstTry.call;
      expect(firstTry.statuses).toEqual([200]);
      expect(db.receipts).toHaveLength(1);

      // A retry after the durable receipt observes the same event and outcome.
      const again = send(deliver(nowSec() + 1));
      expect(await again.call).toEqual(first);
      expect(db.receipts).toHaveLength(1);
      expect(db.receipts[0].duplicate_count).toBe(1);
    }
  });
});
