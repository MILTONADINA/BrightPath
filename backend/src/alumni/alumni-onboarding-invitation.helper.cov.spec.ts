import { ErrorCode } from '../common/errors/error-codes';
import {
  issueInvitation,
  settleInvitationOutcome,
  UNCONFIGURED_ONBOARDING_PORTS,
} from './alumni-onboarding-invitation.helper';

describe('UNCONFIGURED_ONBOARDING_PORTS', () => {
  it('refuses every fact and the sender', async () => {
    await expect(
      UNCONFIGURED_ONBOARDING_PORTS.awardFacts('t', 'a'),
    ).resolves.toBeNull();
    await expect(
      UNCONFIGURED_ONBOARDING_PORTS.purposeBasis('t', 'o'),
    ).resolves.toBeNull();
    await expect(
      UNCONFIGURED_ONBOARDING_PORTS.destination('t', 's', 'd'),
    ).resolves.toEqual({
      verified: false,
      channelConsented: false,
    });
    expect(UNCONFIGURED_ONBOARDING_PORTS.senderAdmitted()).toBe(false);
    await expect(
      UNCONFIGURED_ONBOARDING_PORTS.ceremonySubject('t', 'p', 'e'),
    ).resolves.toBeNull();
    await expect(
      UNCONFIGURED_ONBOARDING_PORTS.send({
        destinationRef: 'd',
        secret: 'idem-test-1',
        expiresAt: new Date('2026-01-01T00:00:00Z'),
      }),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_PROVIDER_UNADMITTED },
    });
  });
});

describe('issueInvitation refusals', () => {
  const actor = {
    tenantId: 'tenant-test-1',
    organizationId: 'org-test-1',
    userId: 'user-test-1',
    capabilities: new Set<string>(),
  };

  it('refuses an actor without alumni.invite', async () => {
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const deps = { prisma: {}, audit };
    await expect(
      issueInvitation(
        deps as never,
        UNCONFIGURED_ONBOARDING_PORTS,
        actor as never,
        {
          eligibility_id: 'elig-1',
          destination_ref: 'dest-1',
          intent_id: 'idem-test-1',
        },
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_CAPABILITY_MISSING },
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-test-1',
        schoolId: 'org-test-1',
      }),
      expect.anything(),
    );
  });

  it('records a bounce when the admitted sender fails', async () => {
    const invitation = {
      id: 'inv-1',
      state: 'ISSUED',
      eligibility_id: 'elig-1',
    };
    const tx = {
      alumni_eligibility: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'elig-1', state: 'INVITED', version: 2 }),
      },
      alumni_invitations: {
        create: jest.fn().mockResolvedValue(invitation),
        findFirst: jest.fn().mockResolvedValue(invitation),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = {
      alumni_invitations: {
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
      },
      alumni_eligibility: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'elig-1',
          student_id: 'stu-1',
          state: 'ELIGIBLE',
          purpose_ref: 'purpose-1',
          version: 1,
        }),
      },
      $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) =>
        fn(tx),
      ),
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const ports = {
      destination: jest
        .fn()
        .mockResolvedValue({ verified: true, channelConsented: true }),
      senderAdmitted: () => true,
      send: jest.fn().mockRejectedValue(new Error('down')),
    };
    const invited = {
      ...actor,
      capabilities: new Set(['alumni.invite']),
    };
    const result = await issueInvitation(
      { prisma, audit } as never,
      ports as never,
      invited as never,
      {
        eligibility_id: 'elig-1',
        destination_ref: 'dest-1',
        intent_id: 'idem-test-1',
      },
      new Date('2026-11-01T00:00:00Z'),
    );
    expect(result).toMatchObject({ id: 'inv-1', state: 'BOUNCED' });
    expect(tx.alumni_invitations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'inv-1', state: 'ISSUED' }),
        data: expect.objectContaining({ state: 'BOUNCED' }),
      }),
    );
  });
});

describe('issueInvitation edge paths', () => {
  const NOW = new Date('2026-11-01T00:00:00Z');
  const invited = {
    tenantId: 'tenant-test-1',
    organizationId: 'org-test-1',
    userId: 'user-test-1',
    capabilities: new Set<string>(['alumni.invite']),
  };
  const body = {
    eligibility_id: 'elig-1',
    destination_ref: 'dest-1',
    intent_id: 'idem-test-1',
  };

  function build(
    opts: {
      prior?: unknown;
      eligibility?: unknown;
      moved?: number;
      admitted?: boolean;
    } = {},
  ) {
    const tx = {
      alumni_eligibility: {
        updateMany: jest.fn().mockResolvedValue({ count: opts.moved ?? 1 }),
      },
      alumni_invitations: { create: jest.fn() },
    };
    const prisma = {
      alumni_invitations: {
        findFirst: jest.fn().mockResolvedValue(opts.prior ?? null),
        count: jest.fn().mockResolvedValue(0),
      },
      alumni_eligibility: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            'eligibility' in opts
              ? opts.eligibility
              : {
                  id: 'elig-1',
                  student_id: 'stu-1',
                  state: 'ELIGIBLE',
                  purpose_ref: 'purpose-1',
                  version: 1,
                },
          ),
      },
      $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) =>
        fn(tx),
      ),
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const ports = {
      destination: jest
        .fn()
        .mockResolvedValue({ verified: true, channelConsented: true }),
      senderAdmitted: () => opts.admitted ?? true,
      send: jest.fn(),
    };
    return {
      deps: { prisma, audit } as never,
      prisma,
      tx,
      audit,
      ports: ports as never,
      sender: ports,
    };
  }

  it('replays a committed identical intent without touching eligibility', async () => {
    const expires = new Date('2026-11-08T00:00:00Z');
    const h = build({
      prior: {
        id: 'inv-7',
        state: 'ISSUED',
        eligibility_id: 'elig-1',
        destination_ref: 'dest-1',
        expires_at: expires,
      },
    });
    const out = await issueInvitation(
      h.deps,
      h.ports,
      invited as never,
      body,
      NOW,
    );
    expect(out).toEqual({
      id: 'inv-7',
      state: 'ISSUED',
      expires_at: expires.toISOString(),
    });
    expect(h.prisma.alumni_eligibility.findFirst).not.toHaveBeenCalled();
    expect(h.sender.send).not.toHaveBeenCalled();
  });

  it('answers not found for an eligibility outside the scope', async () => {
    const h = build({ eligibility: null });
    await expect(
      issueInvitation(h.deps, h.ports, invited as never, body, NOW),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.RESOURCE_NOT_FOUND },
    });
  });

  it('refuses and audits when the sender is not admitted, sending nothing', async () => {
    const h = build({ admitted: false });
    await expect(
      issueInvitation(h.deps, h.ports, invited as never, body, NOW),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_PROVIDER_UNADMITTED },
    });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(h.sender.send).not.toHaveBeenCalled();
  });

  it('refuses a stale eligibility version and issues no invitation', async () => {
    const h = build({ moved: 0 });
    await expect(
      issueInvitation(h.deps, h.ports, invited as never, body, NOW),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_VERSION_STALE },
    });
    expect(h.tx.alumni_invitations.create).not.toHaveBeenCalled();
    expect(h.sender.send).not.toHaveBeenCalled();
  });
});

describe('settleInvitationOutcome missing records', () => {
  const input = {
    tenant_id: 'tenant-test-1',
    organization_id: 'org-test-1',
    invitationId: 'inv-1',
    outcome: 'DECLINED' as const,
  };

  it('answers not found when the invitation or its eligibility is missing', async () => {
    const mk = (invitation: unknown, eligibility: unknown) => {
      const tx = {
        alumni_invitations: {
          findFirst: jest.fn().mockResolvedValue(invitation),
          updateMany: jest.fn(),
        },
        alumni_eligibility: {
          findFirst: jest.fn().mockResolvedValue(eligibility),
          updateMany: jest.fn(),
        },
      };
      return {
        prisma: { $transaction: (fn: (c: typeof tx) => unknown) => fn(tx) },
        audit: { logAwait: jest.fn() },
        tx,
      };
    };
    const noInv = mk(null, null);
    await expect(
      settleInvitationOutcome(noInv as never, input),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.RESOURCE_NOT_FOUND },
    });
    expect(noInv.tx.alumni_eligibility.findFirst).not.toHaveBeenCalled();
    const noElig = mk({ id: 'inv-1', eligibility_id: 'elig-1' }, null);
    await expect(
      settleInvitationOutcome(noElig as never, input),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.RESOURCE_NOT_FOUND },
    });
    expect(noElig.tx.alumni_eligibility.updateMany).not.toHaveBeenCalled();
    expect(noElig.tx.alumni_invitations.updateMany).not.toHaveBeenCalled();
  });
});
