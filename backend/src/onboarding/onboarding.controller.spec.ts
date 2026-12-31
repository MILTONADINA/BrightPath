import { Test, TestingModule } from '@nestjs/testing';
import { OnboardingController } from './onboarding.controller';
import { OnboardingInvitationsController } from './onboarding-invitations.controller';
import { OnboardingService } from './onboarding.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

describe('OnboardingController', () => {
  // OWNER-INVITE-001: token digests are keyed by ENCRYPTION_KEY, and production
  // fails closed without it. Scope the key to this suite so it cannot leak into
  // other spec files that share the jest worker.
  const previousEncryptionKey = process.env.ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'onboarding-invitation-test-key';
  });
  afterAll(() => {
    if (previousEncryptionKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = previousEncryptionKey;
  });
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: OnboardingController & OnboardingInvitationsController;
  let service: typeof mockService;

  const mockService = {
    getIncompleteState: jest.fn(),
    getOnboardingState: jest.fn(),
    createInvitation: jest.fn(),
    sendOtp: jest.fn(),
    verifyOtp: jest.fn(),
  };

  const mockPrisma = {
    user_invitations_v2: { findFirst: jest.fn(), updateMany: jest.fn() },
    organizations: { findFirst: jest.fn() },
    profiles: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    public_users: { findUnique: jest.fn(), create: jest.fn() },
    user_roles: {
      create: jest.fn(),
      // INV-AUTHZ-039: the inviter must still hold authority at redemption.
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'owner', organization_id: null }]),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $executeRaw: jest.fn(),
    $transaction: jest.fn((cb: (tx: unknown) => Promise<unknown>) =>
      cb(mockPrisma),
    ),
  };

  // Authenticated user's email matches the happy-path invitation fixtures
  // ('test@test.com'); the email-mismatch guard (R18-12) now fails closed, so
  // an absent email would (correctly) reject every accept. The "differs" case
  // overrides this with a non-matching email to assert the rejection path.
  const user = { sub: 'u1', tenant_id: 't1', email: 'test@test.com' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OnboardingController, OnboardingInvitationsController],
      providers: [
        { provide: OnboardingService, useValue: mockService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const _baseCtrl = module.get<OnboardingController>(OnboardingController);
    const _invitationsCtrl = module.get<OnboardingInvitationsController>(
      OnboardingInvitationsController,
    );
    controller = Object.assign(
      Object.create(null),
      _baseCtrl,
      _invitationsCtrl,
    ) as any;
    for (const ctrl of [_baseCtrl, _invitationsCtrl]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
    service = mockService;
    mockPrisma.user_invitations_v2.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 's1' });
    mockPrisma.profiles.findUnique.mockResolvedValue(null);
    mockPrisma.profiles.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.profiles.create.mockResolvedValue({});
    mockPrisma.public_users.findUnique.mockResolvedValue(null);
    mockPrisma.public_users.create.mockResolvedValue({});
    mockPrisma.user_roles.create.mockResolvedValue({});
    mockPrisma.audit_logs.create.mockResolvedValue({});
  });

  afterEach(() => jest.clearAllMocks());

  describe('GET endpoints', () => {
    it('should get incomplete state', async () => {
      service.getIncompleteState.mockResolvedValue({ step: 2 });
      expect(await controller.getIncompleteState(user)).toEqual({ step: 2 });
    });

    it('should get onboarding state', async () => {
      service.getOnboardingState.mockResolvedValue({ completed: false });
      expect(await controller.getOnboardingState(user)).toEqual({
        completed: false,
      });
    });

    it('should get profile status', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 't1',
        school_id: 's1',
      });
      expect(await controller.getProfileStatus(user)).toEqual({
        tenant_id: 't1',
        school_id: 's1',
      });
    });
  });

  describe('POST endpoints', () => {
    it('requires authentication for both onboarding OTP handlers', () => {
      for (const handler of [
        OnboardingController.prototype.sendOtp,
        OnboardingController.prototype.verifyOtp,
      ]) {
        expect(Reflect.getMetadata(IS_PUBLIC_KEY, handler)).not.toBe(true);
        expect(Reflect.getMetadata(SKIP_ROLES_KEY, handler)).toBe(true);
      }
    });

    it('should send OTP', async () => {
      service.sendOtp.mockResolvedValue({ verificationId: 'v1' });
      expect(
        await controller.sendOtp({ identifier: 'test@test.com' } as any, user),
      ).toEqual({ verificationId: 'v1' });
      expect(service.sendOtp).toHaveBeenCalledWith('test@test.com', {
        userId: 'u1',
        email: 'test@test.com',
      });
    });
  });

  describe('legacy plaintext-token invitation routes (O-21-2 / DC-3)', () => {
    const untouched = () => {
      expect(mockPrisma.user_invitations_v2.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.user_invitations_v2.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
      expect(mockPrisma.profiles.create).not.toHaveBeenCalled();
      expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(service.createInvitation).not.toHaveBeenCalled();
    };
    const expectDisabled = (run: () => unknown) => {
      let caught: unknown = null;
      try {
        run();
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(DomainException);
      expect((caught as DomainException).code).toBe(
        ErrorCode.RELEASE_OPERATION_DISABLED,
      );
      expect((caught as DomainException).getStatus()).toBe(404);
    };

    it('POST onboarding/invitations is denied before any read or write', () => {
      expectDisabled(() => controller.createInvitation());
      untouched();
    });

    it('keeps the createInvitation route and its role metadata', () => {
      expect(
        Reflect.getMetadata(
          ROLES_KEY,
          OnboardingInvitationsController.prototype.createInvitation,
        ),
      ).toEqual([UserRole.OWNER, UserRole.PLATFORM_ADMIN]);
    });

    it('GET onboarding/invitation/:token is denied and reads no token', () => {
      expectDisabled(() => controller.getInvitationByToken('valid-token'));
      untouched();
    });

    it('POST onboarding/invitation/accept is denied before any read or write', () => {
      expectDisabled(() => controller.acceptInvitation());
      untouched();
    });

    it('every legacy denial is byte-identical', () => {
      const bodies = new Set<string>();
      for (const run of [
        () => controller.createInvitation(),
        () => controller.getInvitationByToken('x'),
        () => controller.acceptInvitation(),
      ]) {
        try {
          run();
        } catch (error) {
          bodies.add(JSON.stringify((error as DomainException).getResponse()));
        }
      }
      expect(bodies.size).toBe(1);
    });
  });

  describe('verifyOtp', () => {
    it('should verify OTP code', async () => {
      service.verifyOtp.mockResolvedValue({ success: true });
      const result = await controller.verifyOtp(
        {
          verificationId: 'v1',
          code: '123456',
          identifier: 'test@test.com',
        } as any,
        user,
      );
      expect(result).toEqual({ success: true });
      expect(service.verifyOtp).toHaveBeenCalledWith(
        'v1',
        '123456',
        'test@test.com',
        { userId: 'u1', email: 'test@test.com' },
      );
    });
  });

  describe('getProfileStatus — edge cases', () => {
    it('should return nulls when profile not found', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);
      const result = await controller.getProfileStatus(user);
      expect(result).toEqual({ tenant_id: null, school_id: null });
    });

    it('surfaces a database error instead of 200 nulls (INV-TRUTH-001)', async () => {
      mockPrisma.profiles.findUnique.mockRejectedValue(new Error('DB'));
      await expect(controller.getProfileStatus(user)).rejects.toThrow('DB');
    });
  });

  describe('getOnboardingStatus', () => {
    it('should alias getOnboardingState', async () => {
      service.getOnboardingState.mockResolvedValue({ step: 3 });
      const result = await controller.getOnboardingStatus(user);
      expect(result).toEqual({ step: 3 });
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it("getIncompleteState — falsy tenant/sub — forwards exactly getIncompleteState with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getIncompleteState, controller, [
          {
            sub: '',
            tenant_id: '',
            id: '',
            tenantId: '',
          },
        ]),
      [
        {
          method: 'mockService.getIncompleteState',
          args: [[{ sub: '', tenant_id: '', id: '', tenantId: '' }]],
        },
      ],
      true,
    );
  });

  it("getOnboardingState — falsy tenant/sub — forwards exactly getOnboardingState with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getOnboardingState, controller, [
          {
            sub: '',
            tenant_id: '',
            id: '',
            tenantId: '',
          },
        ]),
      [
        {
          method: 'mockService.getOnboardingState',
          args: [[{ sub: '', tenant_id: '', id: '', tenantId: '' }, undefined]],
        },
      ],
      true,
    );
  });

  it("getOnboardingStatus — falsy tenant/sub — forwards exactly getOnboardingState with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getOnboardingStatus, controller, [
          {
            sub: '',
            tenant_id: '',
            id: '',
            tenantId: '',
          },
        ]),
      [
        {
          method: 'mockService.getOnboardingState',
          args: [[{ sub: '', tenant_id: '', id: '', tenantId: '' }, undefined]],
        },
      ],
      true,
    );
  });

  it("getProfileStatus — falsy tenant/sub — forwards exactly findUnique with the request's own values", async () => {
    await expectDelegatesExactly(
      () =>
        Reflect.apply(controller.getProfileStatus, controller, [
          {
            sub: '',
            tenant_id: '',
            id: '',
            tenantId: '',
          },
        ]),
      [
        {
          method: 'mockPrisma.profiles.findUnique',
          args: [
            [
              {
                where: { id: '' },
                select: { tenant_id: true, school_id: true },
              },
            ],
          ],
        },
      ],
      true,
    );
  });

  const serviceMockBags = (): Record<string, object> => ({
    mockService,
    mockPrisma,
  });
  const mocksIn = (
    value: object,
    path: string,
    depth: number,
  ): [string, jest.Mock][] =>
    Object.entries(value).flatMap(([key, v]): [string, jest.Mock][] =>
      jest.isMockFunction(v)
        ? [[path + '.' + key, v]]
        : v && typeof v === 'object' && depth < 2
          ? mocksIn(v, path + '.' + key, depth + 1)
          : [],
    );
  const allServiceMocks = (): [string, jest.Mock][] =>
    Object.entries(serviceMockBags()).flatMap(([bag, value]) =>
      mocksIn(value, bag, 0),
    );
  const calledServiceMocks = (): { method: string; args: unknown[][] }[] =>
    allServiceMocks()
      .filter(([, m]) => m.mock.calls.length > 0)
      .map(([method, m]) => ({ method, args: m.mock.calls }));
  /** The controller forwards exactly these service calls (identity, tenant and arguments unchanged). */
  async function expectDelegatesExactly(
    call: () => unknown,
    expected: { method: string; args: unknown[][] }[],
    passthrough: boolean,
  ): Promise<void> {
    const sentinel = { sentinel: 'service-result' };
    const mocks = new Map(allServiceMocks());
    mocks.forEach((m) => m.mockClear());
    for (const e of expected)
      mocks.get(e.method)?.mockReturnValueOnce(sentinel);
    const result = await Promise.resolve().then(call);
    expect(calledServiceMocks()).toEqual(expected);
    if (passthrough) expect(result).toBe(sentinel);
  }
});
