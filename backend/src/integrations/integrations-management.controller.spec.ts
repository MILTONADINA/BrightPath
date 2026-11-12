import { authenticatedRequestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { IntegrationsManagementController } from './integrations-management.controller';
import { IntegrationsManagementService } from './integrations-management.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { DomainException } from '../common/errors/domain.exception';
import {
  classifyAttempt,
  isRedirectStatus,
  statusClass,
} from '../common/graph-provider-webhook-delivery-policy-helper';
import {
  assertPublicDestination,
  runVerificationCeremony,
} from './integrations-webhooks-ceremony.helper';
import { pinnedLookup, resolveAndVet } from '../queues/provider-webhook-delivery.helper';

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

  // Feature 76 US-76.1 (BP-BLUEPRINT-0459-AC-001, D4 anchor): the webhook
  // registration/verification ceremony connects only to the address vetted
  // for this attempt, never follows a redirect, and denies a metadata address.
  it('webhook destination redirect is not followed and a metadata address at dispatch is denied', async () => {
    const url = 'https://hooks.example.org/in?token=private';
    const secret = `bpwhsec_${Buffer.alloc(32, 3).toString('base64')}`;
    const now = new Date('2026-11-10T00:00:00Z');
    const publicResolver = jest.fn(async () => [{ address: '93.184.216.34', family: 4 }]);
    const metadataResolver = jest.fn(async () => [{ address: '169.254.169.254', family: 4 }]);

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
    const sent = (redirectPost.mock.calls[0] as unknown as [Record<string, unknown>])[0];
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
    expect(denied).toEqual({ verified: false, reasonClass: 'non_public_address' });
    expect(metadataPost).not.toHaveBeenCalled();

    // A destination vetted public earlier that rebinds is classed `rebinding`.
    await expect(resolveAndVet(url, metadataResolver, true)).resolves.toEqual({
      allow: false,
      reason: 'rebinding',
    });

    // Registration refuses a metadata destination, by name or by literal,
    // with the registered code and no reason echoed.
    await expect(assertPublicDestination(url, metadataResolver)).rejects.toBeInstanceOf(
      DomainException,
    );
    await expect(
      assertPublicDestination('https://169.254.169.254/latest/meta-data', publicResolver),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(assertPublicDestination(url, publicResolver)).resolves.toBeUndefined();
  });
});
