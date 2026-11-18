import { ErrorCode } from '../common/errors/error-codes';
import {
  issueInvitation,
  UNCONFIGURED_ONBOARDING_PORTS,
} from './alumni-onboarding-invitation.helper';

describe('UNCONFIGURED_ONBOARDING_PORTS', () => {
  it('refuses every fact and the sender', async () => {
    await expect(UNCONFIGURED_ONBOARDING_PORTS.awardFacts('t', 'a')).resolves.toBeNull();
    await expect(UNCONFIGURED_ONBOARDING_PORTS.purposeBasis('t', 'o')).resolves.toBeNull();
    await expect(UNCONFIGURED_ONBOARDING_PORTS.destination('t', 's', 'd')).resolves.toEqual({
      verified: false,
      channelConsented: false,
    });
    expect(UNCONFIGURED_ONBOARDING_PORTS.senderAdmitted()).toBe(false);
    await expect(UNCONFIGURED_ONBOARDING_PORTS.ceremonySubject('t', 'p', 'e')).resolves.toBeNull();
    await expect(UNCONFIGURED_ONBOARDING_PORTS.send({
      destinationRef: 'd', secret: 'idem-test-1', expiresAt: new Date('2026-01-01T00:00:00Z'),
    })).rejects.toMatchObject({ response: { code: ErrorCode.ALUMNI_PROVIDER_UNADMITTED } });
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
      issueInvitation(deps as never, UNCONFIGURED_ONBOARDING_PORTS, actor as never, {
        eligibility_id: 'elig-1', destination_ref: 'dest-1', intent_id: 'idem-test-1',
      }),
    ).rejects.toMatchObject({ response: { code: ErrorCode.ALUMNI_CAPABILITY_MISSING } });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'tenant-test-1', schoolId: 'org-test-1' }),
      expect.anything(),
    );
  });

  it('records a bounce when the admitted sender fails', async () => {
    const invitation = { id: 'inv-1', state: 'ISSUED', eligibility_id: 'elig-1' };
    const tx = {
      alumni_eligibility: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn().mockResolvedValue({ id: 'elig-1', state: 'INVITED', version: 2 }),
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
          id: 'elig-1', student_id: 'stu-1', state: 'ELIGIBLE', purpose_ref: 'purpose-1', version: 1,
        }),
      },
      $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const ports = {
      destination: jest.fn().mockResolvedValue({ verified: true, channelConsented: true }),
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
      { eligibility_id: 'elig-1', destination_ref: 'dest-1', intent_id: 'idem-test-1' },
      new Date('2026-11-01T00:00:00Z'),
    );
    expect(result).toMatchObject({ id: 'inv-1', state: 'BOUNCED' });
    expect(tx.alumni_invitations.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: 'inv-1', state: 'ISSUED' }),
      data: expect.objectContaining({ state: 'BOUNCED' }),
    }));
  });
});
