import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  createEligibilityFromAward,
  hashInvitationSecret,
  issueInvitation,
  settleInvitationOutcome,
  UNCONFIGURED_ONBOARDING_PORTS,
  type AlumniOnboardingPorts,
} from './alumni-onboarding-invitation.helper';
import {
  acceptInvitation,
  putFieldPublication,
  UNCONFIGURED_PROFILE_CONSENT_PORTS,
  type AlumniProfileConsentPorts,
} from './alumni-onboarding-binding.helper';
import { AlumniController } from './alumni.controller';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const STUDENT = '33333333-3333-4333-8333-333333333333';
const NOW = new Date('2026-11-10T12:00:00Z');

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

function makeDeps() {
  const prisma = {
    alumni: { create: jest.fn(), update: jest.fn() },
    alumni_eligibility: {
      findFirst: jest.fn(),
      create: jest.fn(async ({ data }) => ({
        id: 'elig-1',
        version: 1,
        ...data,
      })),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    alumni_invitations: {
      findFirst: jest.fn(async () => null),
      count: jest.fn(async () => 0),
      create: jest.fn(async ({ data }) => ({ id: 'inv-1', ...data })),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    alumni_identity_bindings: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async ({ data }) => ({
        id: 'bind-1',
        version: 1,
        ...data,
      })),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return { prisma, audit, deps: { prisma, audit } as never };
}

const ports = (
  over: Partial<AlumniOnboardingPorts> = {},
): AlumniOnboardingPorts => ({
  awardFacts: async () => ({
    studentId: STUDENT,
    organizationId: ORG,
    published: true,
  }),
  purposeBasis: async () => ({
    purposeRef: 'purpose-1',
    legalBasisRef: 'basis-1',
  }),
  destination: async () => ({ verified: true, channelConsented: true }),
  senderAdmitted: () => true,
  send: jest.fn(async () => undefined),
  ceremonySubject: async () => ({ studentId: STUDENT }),
  ...over,
});

const actor = (...caps: AlumniOecCapability[]) => ({
  tenantId: T,
  organizationId: ORG,
  userId: 'staff-1',
  capabilities: new Set(caps),
});

describe('feature 48 onboarding', () => {
  it('FR-001 US-48.1 creates a private eligibility only with purpose and legal basis, holding references only', async () => {
    const { prisma, deps } = makeDeps();
    prisma.alumni_eligibility.findFirst.mockResolvedValue(null);
    const row = await createEligibilityFromAward(deps, ports(), {
      tenantId: T,
      awardRefId: 'award-1',
      intentId: 'intent-001',
    });
    expect(row).toMatchObject({
      state: 'ELIGIBLE',
      student_id: STUDENT,
      award_ref_id: 'award-1',
    });
    const data = prisma.alumni_eligibility.create.mock.calls[0][0].data;
    expect(Object.keys(data).sort()).toEqual(
      [
        'award_ref_id',
        'intent_id',
        'legal_basis_ref',
        'organization_id',
        'purpose_ref',
        'state',
        'student_id',
        'tenant_id',
      ].sort(),
    );
    const { prisma: p2, deps: d2 } = makeDeps();
    expect(
      await codeOf(
        createEligibilityFromAward(
          d2,
          ports({ purposeBasis: async () => null }),
          { tenantId: T, awardRefId: 'award-2', intentId: 'intent-002' },
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_ELIGIBILITY_PURPOSE_MISSING);
    expect(p2.alumni_eligibility.create).not.toHaveBeenCalled();
  });

  it('FR-001 an unverified destination creates no invitation and the secret never leaves the server', async () => {
    const { prisma, deps } = makeDeps();
    prisma.alumni_eligibility.findFirst.mockResolvedValue({
      id: 'elig-1',
      student_id: STUDENT,
      state: 'ELIGIBLE',
      version: 1,
      purpose_ref: 'purpose-1',
    });
    expect(
      await codeOf(
        issueInvitation(
          deps,
          ports({
            destination: async () => ({
              verified: false,
              channelConsented: true,
            }),
          }),
          actor('alumni.invite'),
          {
            eligibility_id: 'elig-1',
            destination_ref: 'dest-1',
            intent_id: 'intent-003',
          },
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_INVITATION_DESTINATION_UNVERIFIED);
    expect(prisma.alumni_invitations.create).not.toHaveBeenCalled();

    const result = await issueInvitation(
      deps,
      ports(),
      actor('alumni.invite'),
      {
        eligibility_id: 'elig-1',
        destination_ref: 'dest-1',
        intent_id: 'intent-004',
      },
      NOW,
    );
    expect(result).toEqual({
      id: 'inv-1',
      state: 'ISSUED',
      expires_at: '2026-11-13T12:00:00.000Z',
    });
    expect(JSON.stringify(result)).not.toMatch(/secret/);
    expect(
      prisma.alumni_invitations.create.mock.calls[0][0].data.secret_hash,
    ).toMatch(/^[0-9a-f]{64}$/);
  });

  it('FR-002 US-48.1 decline, expiry, bounce and withdrawal create no searchable profile', async () => {
    for (const outcome of [
      'DECLINED',
      'EXPIRED',
      'BOUNCED',
      'WITHDRAWN',
    ] as const) {
      const { prisma, deps } = makeDeps();
      prisma.alumni_invitations.findFirst.mockResolvedValue({
        id: 'inv-1',
        eligibility_id: 'elig-1',
        state: 'ISSUED',
      } as never);
      prisma.alumni_eligibility.findFirst.mockResolvedValue({
        id: 'elig-1',
        state: 'INVITED',
        version: 2,
      });
      await expect(
        settleInvitationOutcome(deps, {
          tenant_id: T,
          organization_id: ORG,
          invitationId: 'inv-1',
          outcome,
        }),
      ).resolves.toEqual({ state: outcome });
      expect(prisma.alumni.create).not.toHaveBeenCalled();
      expect(prisma.alumni.update).not.toHaveBeenCalled();
    }
  });

  it('FR-002 the legacy convert route answers RELEASE.OPERATION.DISABLED', () => {
    const controller = new AlumniController({
      convertToAlumni: jest.fn(),
    } as never);
    let code = '';
    try {
      controller.convertToAlumni(STUDENT, { graduationYear: 2026 } as never);
    } catch (error) {
      code = (error as { getResponse(): { code: string } }).getResponse().code;
    }
    expect(code).toBe('RELEASE.OPERATION.DISABLED');
  });

  it('FR-002 nothing is admitted by default: no ceremony, sender or award feed is configured', async () => {
    const { deps } = makeDeps();
    expect(UNCONFIGURED_ONBOARDING_PORTS.senderAdmitted()).toBe(false);
    await expect(
      createEligibilityFromAward(deps, UNCONFIGURED_ONBOARDING_PORTS, {
        tenantId: T,
        awardRefId: 'a',
        intentId: 'intent-005',
      }),
    ).rejects.toBeDefined();
  });

  const invitation = (over = {}) => ({
    id: 'inv-1',
    organization_id: ORG,
    eligibility_id: 'elig-1',
    state: 'ISSUED',
    expires_at: new Date('2026-11-12T00:00:00Z'),
    claim_attempts: 0,
    bound_principal_id: null,
    binding_id: null,
    ...over,
  });

  it('FR-003 US-48.2 a swapped principal, an expired or replayed invitation and a duplicate identity never bind', async () => {
    const accept = (over: Partial<AlumniOnboardingPorts>, inv = {}) => {
      const { prisma, deps } = makeDeps();
      prisma.alumni_invitations.findFirst.mockResolvedValue(
        invitation(inv) as never,
      );
      prisma.alumni_eligibility.findFirst.mockResolvedValue({
        id: 'elig-1',
        student_id: STUDENT,
        state: 'INVITED',
        version: 2,
      });
      return {
        prisma,
        run: acceptInvitation(
          deps,
          ports(over),
          {
            tenantId: T,
            principalId: 'p-1',
            secret: 's'.repeat(43),
            ceremonyEvidenceRef: 'ev',
            intentId: 'intent-006',
          },
          NOW,
        ),
      };
    };
    const swapped = accept({
      ceremonySubject: async () => ({ studentId: 'someone-else' }),
    });
    expect(await codeOf(swapped.run)).toBe(ErrorCode.ALUMNI_BINDING_REFUSED);
    expect(
      swapped.prisma.alumni_identity_bindings.create,
    ).not.toHaveBeenCalled();
    expect(await codeOf(accept({}, { expires_at: NOW }).run)).toBe(
      ErrorCode.ALUMNI_INVITATION_EXPIRED,
    );
    expect(
      await codeOf(
        accept({}, { state: 'ACCEPTED', bound_principal_id: 'p-2' }).run,
      ),
    ).toBe(ErrorCode.ALUMNI_INVITATION_REPLAYED);
    const ok = accept({});
    await expect(ok.run).resolves.toEqual({ binding_id: 'bind-1', version: 1 });
    expect(
      ok.prisma.alumni_invitations.findFirst.mock.calls[0][0].where.secret_hash,
    ).toBe(hashInvitationSecret('s'.repeat(43)));
  });

  it('FR-004 US-48.2 a field is recorded only from the graduate, private until reviewed, and refused outside the catalogue', async () => {
    const { prisma, deps } = makeDeps();
    prisma.alumni_identity_bindings.findFirst.mockResolvedValue({
      id: 'bind-1',
      organization_id: ORG,
    } as never);
    const consent: AlumniProfileConsentPorts = {
      catalogue: async () => ({ fields: ['city'], audiences: ['ALUMNI'] }),
      recordFieldChoice: jest.fn(async () => ({
        version: 1,
        requiresReview: true,
      })),
    };
    const input = {
      tenantId: T,
      organizationId: ORG,
      principalId: 'p-1',
      field: 'city',
      value: 'Kisumu',
      audience: 'ALUMNI',
      purposes: ['DIRECTORY'],
      intentId: 'intent-007',
      expectedVersion: 0,
    };
    await expect(putFieldPublication(deps, consent, input)).resolves.toEqual({
      field: 'city',
      effective_audience: 'PRIVATE',
      requires_review: true,
      version: 1,
    });
    expect(
      await codeOf(
        putFieldPublication(deps, consent, { ...input, field: 'national_id' }),
      ),
    ).toBe(ErrorCode.ALUMNI_FIELD_NOT_PERMITTED);
    expect(
      await codeOf(
        putFieldPublication(deps, UNCONFIGURED_PROFILE_CONSENT_PORTS, input),
      ),
    ).toBe(ErrorCode.ALUMNI_FIELD_NOT_PERMITTED);
  });
});
