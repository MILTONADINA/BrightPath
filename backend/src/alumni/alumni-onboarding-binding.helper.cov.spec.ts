import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  acceptInvitation,
  UNCONFIGURED_PROFILE_CONSENT_PORTS,
} from './alumni-onboarding-binding.helper';

describe('UNCONFIGURED_PROFILE_CONSENT_PORTS', () => {
  it('offers an empty catalogue and refuses a field write', async () => {
    await expect(
      UNCONFIGURED_PROFILE_CONSENT_PORTS.catalogue('t', 'o'),
    ).resolves.toEqual({
      fields: [],
      audiences: [],
    });
    await expect(
      UNCONFIGURED_PROFILE_CONSENT_PORTS.recordFieldChoice({} as never),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_FIELD_NOT_PERMITTED },
    });
  });
});

describe('acceptInvitation edges', () => {
  const input = {
    tenantId: 'tenant-test-1',
    principalId: 'user-test-1',
    secret: 'idem-test-1',
    ceremonyEvidenceRef: 'ceremony-1',
    intentId: 'idem-test-1',
  };
  const invitation = {
    id: 'inv-1',
    organization_id: 'org-test-1',
    eligibility_id: 'elig-1',
    state: 'ISSUED',
    expires_at: new Date('2099-01-01T00:00:00Z'),
    claim_attempts: 0,
    bound_principal_id: null,
    binding_id: null,
  };

  it('returns the committed binding when the same principal replays an acceptance', async () => {
    const prisma = {
      alumni_invitations: {
        findFirst: jest.fn().mockResolvedValue({
          ...invitation,
          state: 'ACCEPTED',
          bound_principal_id: 'user-test-1',
          binding_id: 'bind-1',
        }),
      },
      alumni_identity_bindings: {
        findFirst: jest.fn().mockResolvedValue({ id: 'bind-1', version: 2 }),
      },
    };
    const result = await acceptInvitation(
      { prisma, audit: { logAwait: jest.fn() } } as never,
      {} as never,
      input,
    );
    expect(result).toEqual({ binding_id: 'bind-1', version: 2 });
    expect(prisma.alumni_identity_bindings.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-test-1',
        organization_id: 'org-test-1',
        id: 'bind-1',
      },
    });
  });

  it('refuses a compare-and-set that loses the invitation or eligibility row', async () => {
    const tx = {
      alumni_identity_bindings: {
        create: jest.fn().mockResolvedValue({ id: 'bind-2', version: 1 }),
      },
      alumni_invitations: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      alumni_eligibility: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = bindingPrisma(tx);
    await expect(
      acceptInvitation(deps(prisma), ports(), input),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_INVITATION_REPLAYED },
    });
  });

  it('maps a unique binding clash to ALUMNI_BINDING_DUPLICATE', async () => {
    const tx = {
      alumni_identity_bindings: {
        create: jest
          .fn()
          .mockRejectedValue(
            new Prisma.PrismaClientKnownRequestError('unique', {
              code: 'P2002',
              clientVersion: '5.0.0',
            }),
          ),
      },
      alumni_invitations: { updateMany: jest.fn() },
      alumni_eligibility: { updateMany: jest.fn() },
    };
    const prisma = bindingPrisma(tx);
    await expect(
      acceptInvitation(deps(prisma), ports(), input),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_BINDING_DUPLICATE },
    });
  });
});

function deps(prisma: unknown) {
  return {
    prisma,
    audit: { logAwait: jest.fn().mockResolvedValue(undefined) },
  } as never;
}

function ports() {
  return {
    ceremonySubject: jest.fn().mockResolvedValue({ studentId: 'stu-1' }),
  } as never;
}

function bindingPrisma(tx: unknown) {
  return {
    alumni_invitations: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'inv-1',
        organization_id: 'org-test-1',
        eligibility_id: 'elig-1',
        state: 'ISSUED',
        expires_at: new Date('2099-01-01T00:00:00Z'),
        claim_attempts: 0,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    alumni_eligibility: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          id: 'elig-1',
          student_id: 'stu-1',
          state: 'INVITED',
          version: 1,
        }),
    },
    alumni_identity_bindings: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(async (fn: (client: unknown) => unknown) => fn(tx)),
  };
}
