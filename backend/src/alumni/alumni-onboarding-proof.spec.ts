import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  createEligibilityFromAward,
  hashInvitationSecret,
  issueInvitation,
  settleInvitationOutcome,
  type AlumniOnboardingPorts,
} from './alumni-onboarding-invitation.helper';
import {
  acceptInvitation,
  putFieldPublication,
  type AlumniProfileConsentPorts,
} from './alumni-onboarding-binding.helper';
import { AlumniController } from './alumni.controller';

/**
 * Feature 48 proof: BP-BLUEPRINT-0708-001 (FR-001, FR-002) and
 * BP-BLUEPRINT-0709-001 (FR-003, FR-004), through the real helpers; only the
 * Prisma client, audit sink and cross-feature ports are doubled.
 */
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
    students: { update: jest.fn(), updateMany: jest.fn() },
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

const eligibleRow = {
  id: 'elig-1',
  student_id: STUDENT,
  state: 'ELIGIBLE',
  version: 1,
  purpose_ref: 'purpose-1',
};
const issue = (deps: never, p: AlumniOnboardingPorts, intent: string) =>
  issueInvitation(
    deps,
    p,
    actor('alumni.invite'),
    { eligibility_id: 'elig-1', destination_ref: 'dest-1', intent_id: intent },
    NOW,
  );

describe('BP-BLUEPRINT-0708-001 FR-001 / FR-002 private eligibility and invitation', () => {
  it('BP-BLUEPRINT-0708-001 FR-001: an unpublished award or a missing legal basis creates no eligibility, and the lookup is tenant and school scoped', async () => {
    const unpublished = makeDeps();
    expect(
      await codeOf(
        createEligibilityFromAward(
          unpublished.deps,
          ports({
            awardFacts: async () => ({
              studentId: STUDENT,
              organizationId: ORG,
              published: false,
            }),
          }),
          {
            tenantId: T,
            awardRefId: 'award-1',
            intentId: 'intent-101',
          },
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(unpublished.prisma.alumni_eligibility.create).not.toHaveBeenCalled();

    const noBasis = makeDeps();
    expect(
      await codeOf(
        createEligibilityFromAward(
          noBasis.deps,
          ports({
            purposeBasis: async () => ({ purposeRef: 'p', legalBasisRef: '' }),
          }),
          {
            tenantId: T,
            awardRefId: 'award-1',
            intentId: 'intent-102',
          },
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_ELIGIBILITY_PURPOSE_MISSING);
    expect(noBasis.prisma.alumni_eligibility.create).not.toHaveBeenCalled();

    const ok = makeDeps();
    ok.prisma.alumni_eligibility.findFirst.mockResolvedValue(null);
    await createEligibilityFromAward(ok.deps, ports(), {
      tenantId: T,
      awardRefId: 'award-1',
      intentId: 'intent-103',
    });
    expect(
      ok.prisma.alumni_eligibility.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: T, organization_id: ORG, award_ref_id: 'award-1' });
  });

  it('BP-BLUEPRINT-0708-001 FR-001: a re-delivered award replays the one eligibility and a different intent on it is a conflict', async () => {
    const { prisma, deps } = makeDeps();
    prisma.alumni_eligibility.findFirst.mockResolvedValue({
      id: 'elig-9',
      intent_id: 'intent-104',
    });
    await expect(
      createEligibilityFromAward(deps, ports(), {
        tenantId: T,
        awardRefId: 'award-1',
        intentId: 'intent-104',
      }),
    ).resolves.toMatchObject({ id: 'elig-9' });
    expect(
      await codeOf(
        createEligibilityFromAward(deps, ports(), {
          tenantId: T,
          awardRefId: 'award-1',
          intentId: 'intent-105',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    expect(prisma.alumni_eligibility.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0708-001 FR-001: an unverified or unconsented destination sends nothing and the refusal audit carries no destination', async () => {
    for (const destination of [
      { verified: false, channelConsented: true },
      { verified: true, channelConsented: false },
    ]) {
      const { prisma, audit, deps } = makeDeps();
      prisma.alumni_eligibility.findFirst.mockResolvedValue(eligibleRow);
      const p = ports({ destination: async () => destination });
      expect(await codeOf(issue(deps, p, 'intent-106'))).toBe(
        ErrorCode.ALUMNI_INVITATION_DESTINATION_UNVERIFIED,
      );
      expect(p.send).not.toHaveBeenCalled();
      expect(prisma.alumni_invitations.create).not.toHaveBeenCalled();
      expect(prisma.alumni_eligibility.updateMany).not.toHaveBeenCalled();
      expect(JSON.stringify(audit.logAwait.mock.calls)).not.toContain('dest-1');
    }
  });

  it('BP-BLUEPRINT-0708-001 FR-001: the fourth issuance to one destination in the window is refused and expiry is 72 hours', async () => {
    const limited = makeDeps();
    limited.prisma.alumni_eligibility.findFirst.mockResolvedValue(eligibleRow);
    limited.prisma.alumni_invitations.count.mockResolvedValue(3);
    expect(await codeOf(issue(limited.deps, ports(), 'intent-107'))).toBe(
      ErrorCode.ALUMNI_INVITATION_RATE_LIMITED,
    );
    const where =
      limited.prisma.alumni_invitations.count.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      destination_ref: 'dest-1',
      purpose_ref: 'purpose-1',
    });
    expect(where.created_at.gte).toEqual(new Date('2026-11-10T11:00:00Z'));

    const ok = makeDeps();
    ok.prisma.alumni_eligibility.findFirst.mockResolvedValue(eligibleRow);
    const p = ports();
    const result = await issue(ok.deps, p, 'intent-108');
    expect(result.expires_at).toBe('2026-11-13T12:00:00.000Z');
    const sent = (p.send as jest.Mock).mock.calls[0][0];
    expect(hashInvitationSecret(sent.secret)).toBe(
      ok.prisma.alumni_invitations.create.mock.calls[0][0].data.secret_hash,
    );
  });

  it('BP-BLUEPRINT-0708-001 FR-002: decline, expiry, bounce and withdrawal move only eligibility and invitation rows in scope', async () => {
    const expected = {
      DECLINED: 'DECLINED',
      EXPIRED: 'EXPIRED',
      BOUNCED: 'BOUNCED',
      WITHDRAWN: 'WITHDRAWN',
    } as const;
    for (const outcome of Object.keys(expected) as (keyof typeof expected)[]) {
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
      ).resolves.toEqual({ state: expected[outcome] });
      expect(
        prisma.alumni_eligibility.updateMany.mock.calls[0][0].where,
      ).toMatchObject({ tenant_id: T, organization_id: ORG, id: 'elig-1' });
      expect(
        prisma.alumni_eligibility.updateMany.mock.calls[0][0].data.state,
      ).toBe(outcome);
      for (const table of [prisma.alumni, prisma.students]) {
        for (const fn of Object.values(table))
          expect(fn).not.toHaveBeenCalled();
      }
    }
    const stale = makeDeps();
    stale.prisma.alumni_invitations.findFirst.mockResolvedValue({
      id: 'inv-1',
      eligibility_id: 'elig-1',
      state: 'ISSUED',
    } as never);
    stale.prisma.alumni_eligibility.findFirst.mockResolvedValue({
      id: 'elig-1',
      state: 'BOUND',
      version: 3,
    });
    expect(
      await codeOf(
        settleInvitationOutcome(stale.deps, {
          tenant_id: T,
          organization_id: ORG,
          invitationId: 'inv-1',
          outcome: 'DECLINED',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
  });

  it('BP-BLUEPRINT-0708-001 FR-002: the legacy convert route is disabled and never reaches the service', () => {
    const convert = jest.fn();
    const controller = new AlumniController({
      convertToAlumni: convert,
    } as never);
    let body: { code?: string } = {};
    try {
      controller.convertToAlumni(STUDENT, { graduationYear: 2026 } as never);
    } catch (error) {
      body = (error as { getResponse(): { code: string } }).getResponse();
    }
    expect(body.code).toBe('RELEASE.OPERATION.DISABLED');
    expect(convert).not.toHaveBeenCalled();
  });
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
const SECRET = 's'.repeat(43);
function accept(
  setup: (p: ReturnType<typeof makeDeps>['prisma']) => void,
  over: Partial<AlumniOnboardingPorts> = {},
  inv = {},
) {
  const made = makeDeps();
  made.prisma.alumni_invitations.findFirst.mockResolvedValue(
    invitation(inv) as never,
  );
  made.prisma.alumni_eligibility.findFirst.mockResolvedValue({
    id: 'elig-1',
    student_id: STUDENT,
    state: 'INVITED',
    version: 2,
  });
  setup(made.prisma);
  return {
    ...made,
    run: () =>
      acceptInvitation(
        made.deps,
        ports(over),
        {
          tenantId: T,
          principalId: 'p-1',
          secret: SECRET,
          ceremonyEvidenceRef: 'ev',
          intentId: 'intent-201',
        },
        NOW,
      ),
  };
}

describe('BP-BLUEPRINT-0709-001 FR-003 / FR-004 binding and field publication', () => {
  it('BP-BLUEPRINT-0709-001 FR-003: a graduate already bound to another principal, or a principal bound to another graduate, never binds a second alumnus', async () => {
    const dupGraduate = accept((p) =>
      p.alumni_identity_bindings.findFirst.mockImplementation((async ({
        where,
      }: {
        where: Record<string, string>;
      }) =>
        where.student_id
          ? { id: 'b-0', student_id: STUDENT, principal_id: 'p-other' }
          : null) as never),
    );
    expect(await codeOf(dupGraduate.run())).toBe(
      ErrorCode.ALUMNI_BINDING_DUPLICATE,
    );
    expect(
      dupGraduate.prisma.alumni_identity_bindings.create,
    ).not.toHaveBeenCalled();

    const dupPrincipal = accept((p) =>
      p.alumni_identity_bindings.findFirst.mockImplementation((async ({
        where,
      }: {
        where: Record<string, string>;
      }) =>
        where.principal_id
          ? { id: 'b-0', student_id: 'other-student', principal_id: 'p-1' }
          : null) as never),
    );
    expect(await codeOf(dupPrincipal.run())).toBe(
      ErrorCode.ALUMNI_BINDING_DUPLICATE,
    );
    expect(
      dupPrincipal.prisma.alumni_identity_bindings.create,
    ).not.toHaveBeenCalled();
    expect(
      JSON.stringify(dupPrincipal.audit.logAwait.mock.calls),
    ).not.toContain(STUDENT);
  });

  it('BP-BLUEPRINT-0709-001 FR-003: the third refused claim exhausts the invitation, a withdrawn eligibility refuses, and the raw secret is never queried', async () => {
    const exhausted = accept(
      (p) => p.alumni_invitations.updateMany.mockResolvedValue({ count: 0 }),
      {},
      { claim_attempts: 3 },
    );
    expect(await codeOf(exhausted.run())).toBe(
      ErrorCode.ALUMNI_INVITATION_RATE_LIMITED,
    );
    expect(
      exhausted.prisma.alumni_invitations.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      claim_attempts: { lt: 3 },
    });

    const withdrawn = accept((p) =>
      p.alumni_eligibility.findFirst.mockResolvedValue({
        id: 'elig-1',
        student_id: STUDENT,
        state: 'WITHDRAWN',
        version: 4,
      }),
    );
    expect(await codeOf(withdrawn.run())).toBe(
      ErrorCode.ALUMNI_BINDING_REFUSED,
    );
    expect(
      JSON.stringify(withdrawn.prisma.alumni_invitations.findFirst.mock.calls),
    ).not.toContain(SECRET);
  });

  it('BP-BLUEPRINT-0709-001 FR-003: a lost-response replay by the same principal returns the committed binding and a concurrent unique-key loss is a duplicate', async () => {
    const replay = accept(
      (p) =>
        p.alumni_identity_bindings.findFirst.mockResolvedValue({
          id: 'bind-7',
          version: 3,
        } as never),
      {},
      { state: 'ACCEPTED', bound_principal_id: 'p-1', binding_id: 'bind-7' },
    );
    await expect(replay.run()).resolves.toEqual({
      binding_id: 'bind-7',
      version: 3,
    });
    expect(
      replay.prisma.alumni_identity_bindings.create,
    ).not.toHaveBeenCalled();

    const race = accept((p) =>
      p.alumni_identity_bindings.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'x',
        }),
      ),
    );
    expect(await codeOf(race.run())).toBe(ErrorCode.ALUMNI_BINDING_DUPLICATE);
  });

  it('BP-BLUEPRINT-0709-001 FR-004: independent purposes are carried per choice, the effective audience stays private and an unlisted audience is refused unrecorded', async () => {
    const { prisma, deps } = makeDeps();
    prisma.alumni_identity_bindings.findFirst.mockResolvedValue({
      id: 'bind-1',
      organization_id: ORG,
    } as never);
    const record = jest.fn(async () => ({ version: 2, requiresReview: true }));
    const consent: AlumniProfileConsentPorts = {
      catalogue: async () => ({
        fields: ['city', 'employer'],
        audiences: ['ALUMNI'],
      }),
      recordFieldChoice: record,
    };
    const input = {
      tenantId: T,
      organizationId: ORG,
      principalId: 'p-1',
      field: 'city',
      value: 'Kisumu',
      audience: 'ALUMNI',
      purposes: ['MENTORSHIP', 'RESEARCH'],
      intentId: 'intent-301',
      expectedVersion: 1,
    };
    await expect(putFieldPublication(deps, consent, input)).resolves.toEqual({
      field: 'city',
      effective_audience: 'PRIVATE',
      requires_review: true,
      version: 2,
    });
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        bindingId: 'bind-1',
        requestedAudience: 'ALUMNI',
        effectiveAudience: 'PRIVATE',
        purposes: ['MENTORSHIP', 'RESEARCH'],
        expectedVersion: 1,
      }),
    );
    expect(
      prisma.alumni_identity_bindings.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: T, organization_id: ORG, principal_id: 'p-1' });

    await expect(
      putFieldPublication(deps, consent, {
        ...input,
        field: 'employer',
        audience: 'PRIVATE',
        purposes: [],
      }),
    ).resolves.toMatchObject({
      requires_review: false,
      effective_audience: 'PRIVATE',
    });
    record.mockClear();
    expect(
      await codeOf(
        putFieldPublication(deps, consent, { ...input, audience: 'PUBLIC' }),
      ),
    ).toBe(ErrorCode.ALUMNI_FIELD_NOT_PERMITTED);
    expect(record).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0709-001 FR-004: a principal with no binding in the school gets a 404 and nothing is recorded', async () => {
    const { deps } = makeDeps();
    const record = jest.fn();
    const consent: AlumniProfileConsentPorts = {
      catalogue: async () => ({ fields: ['city'], audiences: [] }),
      recordFieldChoice: record,
    };
    expect(
      await codeOf(
        putFieldPublication(deps, consent, {
          tenantId: T,
          organizationId: ORG,
          principalId: 'p-9',
          field: 'city',
          value: 'x',
          audience: 'PRIVATE',
          purposes: [],
          intentId: 'intent-302',
          expectedVersion: 0,
        }),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(record).not.toHaveBeenCalled();
  });
});
