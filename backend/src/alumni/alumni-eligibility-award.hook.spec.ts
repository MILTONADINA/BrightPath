import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecFlagReader } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  AlumniEligibilityAwardHook,
  awardEligibilityIntentId,
} from './alumni-eligibility-award.hook';
import {
  UNCONFIGURED_ONBOARDING_PORTS,
  type AlumniOnboardingPorts,
} from './alumni-onboarding-invitation.helper';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const OTHER_ORG = '44444444-4444-4444-8444-444444444444';
const STUDENT = '33333333-3333-4333-8333-333333333333';
const AWARD = '55555555-5555-4555-8555-555555555555';

const ON: AlumniOecFlagReader = {
  isEnabled: (flag) => flag === 'alumni.onboarding.enabled',
};

function makeDeps() {
  const prisma = {
    alumni: { create: jest.fn(), update: jest.fn(), upsert: jest.fn() },
    students: { update: jest.fn() },
    alumni_eligibility: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async ({ data }) => ({
        id: 'elig-1',
        version: 1,
        ...data,
      })),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return { prisma, audit };
}

const ports = (
  over: Partial<AlumniOnboardingPorts> = {},
): AlumniOnboardingPorts => ({
  ...UNCONFIGURED_ONBOARDING_PORTS,
  awardFacts: async () => ({
    studentId: STUDENT,
    organizationId: ORG,
    published: true,
  }),
  purposeBasis: async () => ({
    purposeRef: 'purpose-1',
    legalBasisRef: 'basis-1',
  }),
  ...over,
});

const hook = (
  deps: ReturnType<typeof makeDeps>,
  flags: AlumniOecFlagReader,
  p: AlumniOnboardingPorts,
) =>
  new AlumniEligibilityAwardHook(
    deps.prisma as never,
    deps.audit as never,
    flags,
    p,
  );

const event = { tenantId: T, organizationId: ORG, awardRefId: AWARD };

describe('FR-001 US-48.1 award publication creates only a private eligibility record', () => {
  it('writes nothing while alumni.onboarding.enabled is off (shipped profile)', async () => {
    const deps = makeDeps();
    const result = await hook(
      deps,
      UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS,
      ports(),
    ).onAwardPublished(event);
    expect(result).toEqual({ outcome: 'DISABLED' });
    expect(deps.prisma.alumni_eligibility.create).not.toHaveBeenCalled();
    expect(deps.prisma.alumni_eligibility.findFirst).not.toHaveBeenCalled();
  });

  it('writes nothing with the shipped unconfigured ports even if the flag were on', async () => {
    const deps = makeDeps();
    const result = await hook(
      deps,
      ON,
      UNCONFIGURED_ONBOARDING_PORTS,
    ).onAwardPublished(event);
    expect(result).toEqual({
      outcome: 'REFUSED',
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(deps.prisma.alumni_eligibility.create).not.toHaveBeenCalled();
  });

  it('first graduate (purpose and legal basis approved) gets a references-only eligibility', async () => {
    const deps = makeDeps();
    const result = await hook(deps, ON, ports()).onAwardPublished(event);
    expect(result).toEqual({ outcome: 'RECORDED', eligibilityId: 'elig-1' });
    const data = deps.prisma.alumni_eligibility.create.mock.calls[0][0].data;
    expect(data).toEqual({
      tenant_id: T,
      organization_id: ORG,
      student_id: STUDENT,
      award_ref_id: AWARD,
      purpose_ref: 'purpose-1',
      legal_basis_ref: 'basis-1',
      state: 'ELIGIBLE',
      intent_id: awardEligibilityIntentId(T, AWARD),
    });
    // No searchable profile and no academic write.
    expect(deps.prisma.alumni.create).not.toHaveBeenCalled();
    expect(deps.prisma.alumni.upsert).not.toHaveBeenCalled();
    expect(deps.prisma.students.update).not.toHaveBeenCalled();
  });

  it('second graduate without purpose or legal basis: refused and nothing written', async () => {
    const deps = makeDeps();
    const result = await hook(
      deps,
      ON,
      ports({ purposeBasis: async () => null }),
    ).onAwardPublished(event);
    expect(result.outcome).toBe('REFUSED');
    expect(deps.prisma.alumni_eligibility.create).not.toHaveBeenCalled();
    expect(deps.prisma.alumni.create).not.toHaveBeenCalled();
  });

  it('an award of another school is treated as not found (tenant AND school predicate)', async () => {
    const deps = makeDeps();
    const p = ports({
      awardFacts: async () => ({
        studentId: STUDENT,
        organizationId: OTHER_ORG,
        published: true,
      }),
    });
    const result = await hook(deps, ON, p).onAwardPublished(event);
    expect(result).toEqual({
      outcome: 'REFUSED',
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(deps.prisma.alumni_eligibility.create).not.toHaveBeenCalled();
  });

  it('a re-delivered publication of the same award replays instead of creating a second record', async () => {
    const deps = makeDeps();
    deps.prisma.alumni_eligibility.findFirst.mockResolvedValue({
      id: 'elig-1',
      intent_id: awardEligibilityIntentId(T, AWARD),
    } as never);
    const result = await hook(deps, ON, ports()).onAwardPublished(event);
    expect(result).toEqual({ outcome: 'RECORDED', eligibilityId: 'elig-1' });
    expect(deps.prisma.alumni_eligibility.create).not.toHaveBeenCalled();
    expect(deps.prisma.alumni_eligibility.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: T, organization_id: ORG, award_ref_id: AWARD },
    });
  });

  it('intent ids are stable per award and distinct across awards and tenants', () => {
    expect(awardEligibilityIntentId(T, AWARD)).toBe(
      awardEligibilityIntentId(T, AWARD),
    );
    expect(awardEligibilityIntentId(T, AWARD)).not.toBe(
      awardEligibilityIntentId(T, STUDENT),
    );
    expect(awardEligibilityIntentId(T, AWARD)).not.toBe(
      awardEligibilityIntentId(ORG, AWARD),
    );
  });

  it('infrastructure failures propagate so the publisher can retry with the same intent', async () => {
    const deps = makeDeps();
    deps.prisma.alumni_eligibility.findFirst.mockRejectedValue(
      new Error('db down') as never,
    );
    await expect(
      hook(deps, ON, ports()).onAwardPublished(event),
    ).rejects.toThrow('db down');
  });
});
