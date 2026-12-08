import { Test, TestingModule } from '@nestjs/testing';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import { PrismaService } from '../prisma/prisma.service';
import { INVITATION_ACCEPT_FAILED } from './onboarding-invitation-acceptance-failure.helper';
// Feature 96 FR-009 / SC-004: every invalid-link cause answers one generic body.
import { INVITATION_INVALID_MESSAGE } from './invitation-generic-failure.helper';
import {
  hashInvitationToken,
  invitationTokenDigestCandidates,
} from './invitation-token.helper';

/** Minimal Prisma `where` evaluator for the keys the acceptance claim uses. */
function rowMatchesWhere(
  row: Record<string, unknown>,
  where: Record<string, unknown>,
): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (key === 'expires_at') {
      return (row.expires_at as Date) > (expected as { gt: Date }).gt;
    }
    // Feature 96 FR-009: the token lookup matches any accepted digest candidate.
    if (expected && typeof expected === 'object' && 'in' in expected) {
      return (expected as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === expected;
  });
}

// OWNER-INVITE-001: token digests are keyed by ENCRYPTION_KEY; tests need a key.
process.env.ENCRYPTION_KEY = 'onboarding-invitation-test-key';

describe('OnboardingInvitationAcceptanceService', () => {
  let service: OnboardingInvitationAcceptanceService;

  const mockPrisma = {
    user_invitations_v2: { findFirst: jest.fn(), updateMany: jest.fn() },
    organizations: { findFirst: jest.fn() },
    profiles: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    public_users: { findUnique: jest.fn(), create: jest.fn() },
    staff: { create: jest.fn() },
    user_roles: {
      create: jest.fn(),
      // INV-AUTHZ-039: the inviter must still hold authority at redemption.
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'owner', organization_id: null }]),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    tenants: { findUnique: jest.fn() },
    $executeRaw: jest.fn().mockResolvedValue(1),
    // AUTH-004: the provider-confirmed address of the accepting subject.
    $queryRaw: jest.fn(() => Promise.resolve([{ email: 'test@test.com' }])),
    $transaction: jest.fn((cb: (tx: unknown) => Promise<unknown>) =>
      cb(mockPrisma),
    ),
  };

  const user = { sub: 'u1', tenant_id: 't1', email: 'test@test.com' };

  const pendingInvitation = {
    id: 'inv-1',
    tenant_id: 't1',
    school_id: 's1',
    organization_id: null,
    username: 'test.user',
    role: 'org_admin',
    status: 'pending',
    display_name: 'Test',
    email: 'test@test.com',
    invited_by: 'admin-1',
    expires_at: new Date(Date.now() + 86400000),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OnboardingInvitationAcceptanceService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get(OnboardingInvitationAcceptanceService);
    mockPrisma.user_invitations_v2.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 's1' });
    mockPrisma.profiles.findUnique.mockResolvedValue(null);
    mockPrisma.profiles.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.profiles.create.mockResolvedValue({});
    mockPrisma.public_users.findUnique.mockResolvedValue(null);
    mockPrisma.public_users.create.mockResolvedValue({});
    mockPrisma.user_roles.create.mockResolvedValue({});
    mockPrisma.staff.create.mockResolvedValue({ id: 'staff-principal-tag' });
    mockPrisma.audit_logs.create.mockResolvedValue({});
    mockPrisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getInvitationByToken', () => {
    it('returns only the public preview when found', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        invitation_token: 'tok',
        tenant_note: 'internal note',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const result = await service.getInvitationByToken('tok');

      // Feature 96 FR-009 (BR-05): a pending preview is the role label, school
      // name and a MASKED address only; no username, display name, full
      // address, status or expiry.
      expect(result).toEqual({
        valid: true,
        role: 'org_admin',
        school_name: null,
        masked_email: 't***@test.com',
      });
      for (const leaked of [
        'username',
        'display_name',
        'email',
        'status',
        'expires_at',
      ])
        expect(result).not.toHaveProperty(leaked);
      expect(result).not.toHaveProperty('id');
      expect(result).not.toHaveProperty('tenant_id');
      expect(result).not.toHaveProperty('invited_by');
      expect(result).not.toHaveProperty('invitation_token');
      expect(result).not.toHaveProperty('tenant_note');
      expect(result).not.toHaveProperty('created_at');
      expect(result).not.toHaveProperty('updated_at');
      expect(mockPrisma.user_invitations_v2.findFirst).toHaveBeenCalledWith({
        where: {
          invitation_token: { in: invitationTokenDigestCandidates('tok') },
          status: 'pending',
          expires_at: { gt: expect.any(Date) },
        },
        select: { role: true, email: true },
      });
    });

    it('returns not-found error when missing', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(null);
      expect(await service.getInvitationByToken('bad')).toEqual({
        error: INVITATION_INVALID_MESSAGE,
      });
    });

    it('returns fetch error on DB failure', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockRejectedValue(
        new Error('DB'),
      );
      expect(await service.getInvitationByToken('tok')).toEqual({
        error: INVITATION_INVALID_MESSAGE,
      });
    });
  });

  describe('acceptInvitation', () => {
    it('rejects a role that requires domain provisioning before claiming it', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        role: 'teacher',
      });

      await expect(
        service.acceptInvitation(user, { invitationToken: 'tok' }),
      ).resolves.toEqual({
        success: false,
        error: INVITATION_INVALID_MESSAGE,
      });
      expect(mockPrisma.user_invitations_v2.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('accepts a valid invitation', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      const result = await service.acceptInvitation(user, {
        invitationToken: 'tok',
      });
      expect(result).toEqual({ success: true });
      expect(mockPrisma.user_invitations_v2.findFirst).toHaveBeenCalledWith({
        where: {
          invitation_token: { in: invitationTokenDigestCandidates('tok') },
          status: 'pending',
        },
        omit: { school_id: true },
      });
      expect(mockPrisma.user_invitations_v2.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'inv-1',
          tenant_id: 't1',
          invitation_token: hashInvitationToken('tok'),
          status: 'pending',
          expires_at: { gt: expect.any(Date) },
          email: 'test@test.com',
          role: 'org_admin',
          organization_id: null,
        },
        data: {
          status: 'accepted',
          accepted_at: expect.any(Date),
        },
      });
      expect(mockPrisma.profiles.create).toHaveBeenCalled();
      expect(mockPrisma.user_roles.create).toHaveBeenCalled();
    });

    it('is single-use: a second accept of the same link fails once the first has claimed it', async () => {
      const row: Record<string, unknown> = {
        ...pendingInvitation,
        invitation_token: hashInvitationToken('tok'),
      };
      mockPrisma.user_invitations_v2.findFirst.mockImplementation(
        ({ where }: { where: Record<string, unknown> }) =>
          rowMatchesWhere(row, where) ? { ...row } : null,
      );
      mockPrisma.user_invitations_v2.updateMany.mockImplementation(
        ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          if (!rowMatchesWhere(row, where)) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        },
      );

      await expect(
        service.acceptInvitation(user, { invitationToken: 'tok' }),
      ).resolves.toEqual({ success: true });
      await expect(
        service.acceptInvitation(user, { invitationToken: 'tok' }),
      ).resolves.toEqual({
        success: false,
        error: INVITATION_INVALID_MESSAGE,
      });
      expect(mockPrisma.user_roles.create).toHaveBeenCalledTimes(1);
      expect(row.status).toBe('accepted');
    });

    it.each([
      ['email', 'intruder@test.com'],
      ['role', 'teacher'],
      ['organization_id', 'org-2'],
    ])(
      'loses the claim when the row %s changes after it was read (grant binding)',
      async (field, changed) => {
        const row: Record<string, unknown> = {
          ...pendingInvitation,
          invitation_token: hashInvitationToken('tok'),
        };
        mockPrisma.user_invitations_v2.findFirst.mockImplementation(() => {
          const snapshot = { ...row };
          row[field] = changed;
          return snapshot;
        });
        mockPrisma.user_invitations_v2.updateMany.mockImplementation(
          ({ where }: { where: Record<string, unknown> }) => ({
            count: rowMatchesWhere(row, where) ? 1 : 0,
          }),
        );

        await expect(
          service.acceptInvitation(user, { invitationToken: 'tok' }),
        ).resolves.toEqual({
          success: false,
          error: INVITATION_INVALID_MESSAGE,
        });
        expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
        expect(mockPrisma.profiles.create).not.toHaveBeenCalled();
      },
    );

    it('atomically provisions the staff row for a group-onboarding principal token', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-08-21T22:30:00Z'));
      try {
        mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
          ...pendingInvitation,
          id: 'principal-invite-tag',
          role: 'principal',
          display_name: 'Principal Fixture Tag',
          phone: '+254700000001',
        });

        await expect(
          service.acceptInvitation(user, { invitationToken: 'tok' }),
        ).resolves.toEqual({ success: true });

        expect(mockPrisma.staff.create).toHaveBeenCalledWith({
          data: expect.objectContaining({
            tenant_id: 't1',
            organization_id: 's1',
            user_id: 'u1',
            profile_id: 'u1',
            designation: 'Principal',
            phone: '+254700000001',
            employment_status: 'active',
            hire_date: new Date('2026-08-22T00:00:00.000Z'),
          }),
          select: { id: true },
        });
        expect(mockPrisma.user_roles.create).toHaveBeenCalledWith({
          data: expect.objectContaining({
            user_id: 'u1',
            organization_id: 's1',
            role: 'principal',
          }),
        });
        expect(
          mockPrisma.staff.create.mock.invocationCallOrder[0],
        ).toBeLessThan(
          mockPrisma.user_roles.create.mock.invocationCallOrder[0],
        );
      } finally {
        jest.useRealTimers();
      }
    });

    it('creates the public user mirror before FK-bearing acceptance writes', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );

      await service.acceptInvitation(user, { invitationToken: 'tok' });

      expect(mockPrisma.public_users.create).toHaveBeenCalledWith({
        data: {
          id: 'u1',
          tenant_id: 't1',
          email: 'test@test.com',
          phone: null,
          first_name: 'Test',
          last_name: '',
        },
      });
      expect(
        mockPrisma.public_users.create.mock.invocationCallOrder[0],
      ).toBeLessThan(mockPrisma.profiles.create.mock.invocationCallOrder[0]);
      expect(
        mockPrisma.public_users.create.mock.invocationCallOrder[0],
      ).toBeLessThan(mockPrisma.user_roles.create.mock.invocationCallOrder[0]);
    });

    it('leaves an existing public user mirror untouched', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.public_users.findUnique.mockResolvedValueOnce({ id: 'u1' });

      await service.acceptInvitation(user, { invitationToken: 'tok' });

      expect(mockPrisma.public_users.create).not.toHaveBeenCalled();
      expect(mockPrisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ user_id: 'u1' }),
      });
    });

    it('bounds mirror names to the database column width by code point', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        display_name: `${'😀'.repeat(101)} ${'L'.repeat(101)}`,
      });

      await service.acceptInvitation(user, { invitationToken: 'tok' });

      expect(mockPrisma.public_users.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          first_name: '😀'.repeat(100),
          last_name: 'L'.repeat(100),
        }),
      });
    });

    it('loses safely when cancellation, token rotation, or another accept wins the claim', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.user_invitations_v2.updateMany.mockResolvedValueOnce({
        count: 0,
      });

      expect(
        await service.acceptInvitation(user, { invitationToken: 'tok' }),
      ).toEqual({
        success: false,
        error: INVITATION_INVALID_MESSAGE,
      });
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(mockPrisma.profiles.create).not.toHaveBeenCalled();
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('fails closed when an organization-bound role has no binding', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        school_id: null,
        organization_id: null,
      });

      expect(
        await service.acceptInvitation(user, { invitationToken: 'tok' }),
      ).toEqual({
        success: false,
        error: INVITATION_INVALID_MESSAGE,
      });
      expect(mockPrisma.organizations.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('requires an organization binding for org_admin', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        school_id: null,
        organization_id: null,
        role: 'org_admin',
      });

      await expect(
        service.acceptInvitation(user, { invitationToken: 'tok' }),
      ).resolves.toEqual({
        success: false,
        error: INVITATION_INVALID_MESSAGE,
      });
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('rejects an organization binding outside the invitation tenant', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.organizations.findFirst.mockResolvedValueOnce(null);

      expect(
        await service.acceptInvitation(user, { invitationToken: 'tok' }),
      ).toEqual({
        success: false,
        error: INVITATION_INVALID_MESSAGE,
      });
      expect(mockPrisma.organizations.findFirst).toHaveBeenCalledWith({
        where: { id: 's1', tenant_id: 't1' },
        select: { id: true },
      });
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('uses the canonical organization_id binding when present', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        school_id: 'legacy-org',
        organization_id: 'canonical-org',
      });
      mockPrisma.organizations.findFirst.mockResolvedValueOnce({
        id: 'canonical-org',
      });

      expect(
        await service.acceptInvitation(user, { invitationToken: 'tok' }),
      ).toEqual({ success: true });
      expect(mockPrisma.user_roles.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organization_id: 'canonical-org',
        }),
      });
    });

    it('allows a tenant-governance role without an organization binding', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        school_id: null,
        organization_id: null,
        role: 'owner',
      });

      expect(
        await service.acceptInvitation(user, { invitationToken: 'tok' }),
      ).toEqual({ success: true });
      expect(mockPrisma.user_roles.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ organization_id: null, role: 'owner' }),
      });
    });

    it('grants a legacy school_owner invitation as canonical owner', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        school_id: null,
        organization_id: null,
        role: 'school_owner',
      });

      await expect(
        service.acceptInvitation(user, { invitationToken: 'tok' }),
      ).resolves.toEqual({ success: true });
      expect(mockPrisma.user_roles.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ organization_id: null, role: 'owner' }),
      });
    });

    it('does not rehome an existing profile from another tenant', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.profiles.findUnique.mockResolvedValueOnce({
        tenant_id: 'other-tenant',
      });

      expect(
        await service.acceptInvitation(
          { sub: 'u1', email: 'test@test.com' },
          { invitationToken: 'tok' },
        ),
      ).toEqual({
        success: false,
        error: INVITATION_INVALID_MESSAGE,
      });
      expect(mockPrisma.profiles.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.profiles.create).not.toHaveBeenCalled();
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('rechecks tenant ownership while updating an existing profile', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: 't1' });
      mockPrisma.profiles.updateMany.mockResolvedValueOnce({ count: 0 });

      expect(
        await service.acceptInvitation(user, { invitationToken: 'tok' }),
      ).toEqual({
        success: false,
        error: INVITATION_INVALID_MESSAGE,
      });
      expect(mockPrisma.profiles.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'u1',
          OR: [{ tenant_id: 't1' }, { tenant_id: null }],
        },
        data: expect.objectContaining({ tenant_id: 't1' }),
      });
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('rejects when the authenticated tenant claim belongs elsewhere', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );

      expect(
        await service.acceptInvitation(
          { ...user, tenant_id: 'other-tenant' },
          { invitationToken: 'tok' },
        ),
      ).toEqual({
        success: false,
        error: INVITATION_INVALID_MESSAGE,
      });
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('fails when invitation not found', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(null);
      expect(
        await service.acceptInvitation(user, { invitationToken: 'bad' }),
      ).toEqual({
        success: false,
        error: INVITATION_INVALID_MESSAGE,
      });
    });

    it('fails when invitation expired', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        expires_at: new Date(Date.now() - 86400000),
      });
      expect(
        await service.acceptInvitation(user, { invitationToken: 'tok' }),
      ).toEqual({ success: false, error: INVITATION_INVALID_MESSAGE });
    });

    it('rejects when authenticated email differs from invitation email', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        email: 'invited@test.com',
      });
      const result = await service.acceptInvitation(
        { ...user, email: 'different@test.com' },
        { invitationToken: 'tok' },
      );
      expect(result).toEqual({
        success: false,
        error: INVITATION_INVALID_MESSAGE,
      });
    });

    // R18-12: the email-match guard must fail CLOSED when the JWT carries no
    // email claim and the invitation is email-bound. Previously the
    // `userEmail &&` conjunction short-circuited and the binding was skipped.
    it('rejects an email-bound invitation when the caller JWT has no email claim', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        email: 'invited@test.com',
      });
      const result = await service.acceptInvitation(
        { sub: 'u1', tenant_id: 't1' }, // no email claim
        { invitationToken: 'tok' },
      );
      expect(result).toEqual({
        success: false,
        error: INVITATION_INVALID_MESSAGE,
      });
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('rejects an email-bound invitation when the caller email is empty string', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        email: 'invited@test.com',
      });
      const result = await service.acceptInvitation(
        { sub: 'u1', tenant_id: 't1', email: '' },
        { invitationToken: 'tok' },
      );
      expect(result.success).toBe(false);
      expect(mockPrisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('allows acceptance when the invitation carries no bound email', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        email: null,
      });
      const result = await service.acceptInvitation(
        { sub: 'u1', tenant_id: 't1' }, // no email claim either
        { invitationToken: 'tok' },
      );
      expect(result).toEqual({ success: true });
      expect(mockPrisma.public_users.create).not.toHaveBeenCalled();
      expect(mockPrisma.user_roles.create).toHaveBeenCalled();
      expect(mockPrisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ user_id: null }),
      });
    });

    it('uses the signed email for an unbound legacy invitation when present', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue({
        ...pendingInvitation,
        email: null,
      });

      await service.acceptInvitation(
        { sub: 'u1', tenant_id: 't1', email: 'SIGNED@Test.COM ' },
        { invitationToken: 'tok' },
      );

      expect(mockPrisma.public_users.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ email: 'signed@test.com' }),
      });
      expect(mockPrisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ user_id: 'u1' }),
      });
    });

    // INV-SEC-005: this used to assert the RAW error text was echoed back
    // (`toContain('TX failed')`). The route answers 200, so the global filter
    // never sees it — `String(PrismaClientKnownRequestError)` would have handed
    // an invitee the failing query and the tenant_id in its WHERE.
    it('handles a transaction error without echoing the internal message', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      mockPrisma.$transaction.mockRejectedValueOnce(
        new Error(
          "Invalid `prisma.user_roles.create()` invocation: unique constraint failed WHERE tenant_id = 'tenant-1'",
        ),
      );
      const result = await service.acceptInvitation(user, {
        invitationToken: 'tok',
      });
      expect(result.success).toBe(false);
      expect(result.error).toBe(INVITATION_ACCEPT_FAILED);
      expect(result.error).not.toContain('tenant-1');
      expect(result.error).not.toContain('prisma.user_roles.create');
    });

    it('writes the acceptance audit inside the identity transaction and never acknowledges success when it fails (INV-CONC-002)', async () => {
      mockPrisma.user_invitations_v2.findFirst.mockResolvedValue(
        pendingInvitation,
      );
      let insideTransaction = false;
      const auditTransactionStates: boolean[] = [];
      mockPrisma.$transaction.mockImplementationOnce(async (cb) => {
        insideTransaction = true;
        try {
          return await cb(mockPrisma);
        } finally {
          insideTransaction = false;
        }
      });
      mockPrisma.audit_logs.create.mockImplementationOnce(() => {
        auditTransactionStates.push(insideTransaction);
        return Promise.reject(new Error('audit log db down'));
      });
      const result = await service.acceptInvitation(user, {
        invitationToken: 'tok',
      });
      expect(result).toEqual({
        success: false,
        error: INVITATION_ACCEPT_FAILED,
      });
      expect(auditTransactionStates).toEqual([true]);
    });
  });
});
