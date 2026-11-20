import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ActivitiesRecordsService } from './activities-records.service';
import { ACTIVITY_FACTS_PORT } from './activities-facts.port';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTIVITY_ID,
  ACTOR,
  CONSENT_REF,
  ENROL_INTENT,
  LEARNER_ID,
  OTHER_LEAF,
  OTHER_LEARNER_ID,
  OTHER_TENANT,
  PERIOD_ID,
  SCOPE,
  WITHDRAW_INTENT,
  grantingFacts,
  mockPrisma,
} from './testing/activities-behaviour.fixtures';

async function build(
  prisma: ReturnType<typeof mockPrisma>,
  facts: ReturnType<typeof grantingFacts>,
) {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      ActivitiesRecordsService,
      { provide: PrismaService, useValue: prisma },
      { provide: ACTIVITY_FACTS_PORT, useValue: facts },
    ],
  }).compile();
  return module.get(ActivitiesRecordsService);
}

const enrolInput = {
  learner_id: LEARNER_ID,
  period_id: PERIOD_ID,
  intent_id: ENROL_INTENT,
};

async function errorOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected rejection');
}

describe('FR-002 participation record', () => {
  it('FR-002: missing consent refuses participation with a typed CONSENT_MISSING and writes no enrolment', async () => {
    const prisma = mockPrisma();
    const facts = grantingFacts();
    facts.readConsent.mockResolvedValue({
      state: 'MISSING',
      consentRef: null,
      checkedAt: new Date(),
      grantedAudience: null,
    });
    const service = await build(prisma, facts);

    const error = await errorOf(
      service.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrolInput),
    );

    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.ACTIVITY_CONSENT_MISSING,
    );
    expect(prisma.activity_participation_records.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'refused' }),
      }),
    );
  });

  it('FR-002: unresolved custody refuses with CUSTODY_UNRESOLVED and never defaults to consented', async () => {
    const prisma = mockPrisma();
    const facts = grantingFacts();
    facts.readCustody.mockResolvedValue({
      state: 'UNRESOLVED',
      custodyRef: null,
      checkedAt: new Date(),
    });
    const service = await build(prisma, facts);

    const error = await errorOf(
      service.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrolInput),
    );

    expect((error as DomainException).code).toBe(
      ErrorCode.ACTIVITY_CUSTODY_UNRESOLVED,
    );
    expect(prisma.activity_participation_records.create).not.toHaveBeenCalled();
  });

  it('FR-002: an inactive learner in the leaf is refused as NOT_ELIGIBLE', async () => {
    const prisma = mockPrisma();
    const facts = grantingFacts();
    facts.learnerEligibleInLeaf.mockResolvedValue(false);
    const service = await build(prisma, facts);

    const error = await errorOf(
      service.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrolInput),
    );

    expect((error as DomainException).code).toBe(
      ErrorCode.ACTIVITY_NOT_ELIGIBLE,
    );
  });

  it('FR-002: a learner outside the caller leaf answers the same not-found as an unknown id', async () => {
    const prisma = mockPrisma();
    const facts = grantingFacts();
    facts.learnerExistsInLeaf.mockResolvedValue(false);
    const service = await build(prisma, facts);

    await expect(
      service.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrolInput),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(facts.readConsent).not.toHaveBeenCalled();
  });

  it('FR-002: a granted, eligible learner creates exactly one enrolment with its audit fact in the same transaction', async () => {
    const prisma = mockPrisma();
    prisma.activity_participation_records.findFirst.mockResolvedValue(null);
    prisma.activity_participation_records.create.mockResolvedValue({
      id: 'participation-1',
    });
    const service = await build(prisma, grantingFacts());

    const row = await service.enrolLearner(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      enrolInput,
    );

    expect(row).toEqual({ id: 'participation-1' });
    expect(prisma.activity_participation_records.create).toHaveBeenCalledTimes(
      1,
    );
    expect(prisma.activity_participation_records.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        consent_ref: CONSENT_REF,
        intent_id: ENROL_INTENT,
        status: 'enrolled',
      }),
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'activity.participation.recorded',
          status: 'success',
        }),
      }),
    );
  });

  it('FR-002: replaying the same intent returns the original enrolment and creates nothing', async () => {
    const prisma = mockPrisma();
    prisma.activity_participation_records.findFirst.mockResolvedValue({
      id: 'participation-1',
      activity_id: ACTIVITY_ID,
      learner_id: LEARNER_ID,
      period_id: PERIOD_ID,
      created_by: ACTOR,
    });
    const service = await build(prisma, grantingFacts());

    const row = await service.enrolLearner(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      enrolInput,
    );

    expect(row).toMatchObject({ id: 'participation-1' });
    expect(prisma.activity_participation_records.create).not.toHaveBeenCalled();
  });

  it('FR-002: the same intent for a different learner is a conflict, not a recovery', async () => {
    const prisma = mockPrisma();
    prisma.activity_participation_records.findFirst.mockResolvedValue({
      id: 'participation-1',
      activity_id: ACTIVITY_ID,
      learner_id: LEARNER_ID,
      period_id: PERIOD_ID,
      created_by: ACTOR,
    });
    const service = await build(prisma, grantingFacts());

    const error = await errorOf(
      service.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, {
        ...enrolInput,
        learner_id: OTHER_LEARNER_ID,
      }),
    );

    expect((error as DomainException).code).toBe(
      ErrorCode.ACTIVITY_INTENT_CONFLICT,
    );
  });

  it('FR-002: withdrawing ends the participation and writes only the participation row and audit', async () => {
    const prisma = mockPrisma();
    prisma.activity_participation_records.findFirst
      .mockResolvedValueOnce({
        id: 'participation-1',
        status: 'enrolled',
        withdraw_intent_id: null,
      })
      .mockResolvedValueOnce({ id: 'participation-1', status: 'withdrawn' });
    prisma.activity_participation_records.updateMany.mockResolvedValue({
      count: 1,
    });
    const service = await build(prisma, grantingFacts());

    const row = await service.withdrawParticipation(
      SCOPE,
      ACTOR,
      'participation-1',
      WITHDRAW_INTENT,
    );

    expect(row).toMatchObject({ status: 'withdrawn' });
    expect(
      prisma.activity_participation_records.updateMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: SCOPE.tenantId,
          organization_id: SCOPE.organizationId,
        }),
        data: expect.objectContaining({
          status: 'withdrawn',
          withdraw_intent_id: WITHDRAW_INTENT,
        }),
      }),
    );
    expect(prisma.activity_results.findFirst).not.toHaveBeenCalled();
    expect(prisma.activity_recognitions.create).not.toHaveBeenCalled();
    expect(prisma.activity_media_publications.create).not.toHaveBeenCalled();
  });

  it('FR-002: a second withdrawal answers 409 already withdrawn', async () => {
    const prisma = mockPrisma();
    prisma.activity_participation_records.findFirst.mockResolvedValue({
      id: 'participation-1',
      status: 'withdrawn',
    });
    const service = await build(prisma, grantingFacts());

    const error = await errorOf(
      service.withdrawParticipation(
        SCOPE,
        ACTOR,
        'participation-1',
        WITHDRAW_INTENT,
      ),
    );

    expect((error as DomainException).code).toBe(
      ErrorCode.RESOURCE_ALREADY_EXISTS,
    );
    expect(
      prisma.activity_participation_records.updateMany,
    ).not.toHaveBeenCalled();
  });
});

describe('FR-008 school leaf predicates on every activity query', () => {
  it('FR-008: every participation and activity lookup carries the tenant and the leaf organization_id', async () => {
    const prisma = mockPrisma();
    prisma.activity_participation_records.findFirst.mockResolvedValue(null);
    prisma.activity_participation_records.create.mockResolvedValue({
      id: 'participation-2',
    });
    prisma.activity_participation_records.updateMany.mockResolvedValue({
      count: 1,
    });
    const facts = grantingFacts();
    const service = await build(prisma, facts);

    await service.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrolInput);
    await service
      .withdrawParticipation(SCOPE, ACTOR, 'participation-1', WITHDRAW_INTENT)
      .catch(() => undefined);

    const predicated = [
      ...prisma.extra_curricular_activities.findFirst.mock.calls,
      ...prisma.activity_participation_records.findFirst.mock.calls,
    ];
    expect(predicated.length).toBeGreaterThan(0);
    for (const [args] of predicated) {
      expect(args.where).toMatchObject({
        tenant_id: SCOPE.tenantId,
        organization_id: SCOPE.organizationId,
      });
    }
  });

  it('FR-008: a wrong tenant or a sibling leaf reads nothing of the first and answers not found', async () => {
    const prisma = mockPrisma();
    prisma.extra_curricular_activities.findFirst.mockResolvedValue(null);
    const service = await build(prisma, grantingFacts());

    await expect(
      service.enrolLearner(OTHER_TENANT, ACTOR, ACTIVITY_ID, enrolInput),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.extra_curricular_activities.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: OTHER_TENANT.tenantId,
          organization_id: OTHER_TENANT.organizationId,
        }),
      }),
    );
    expect(prisma.activity_participation_records.create).not.toHaveBeenCalled();
  });
});

describe('FR-008 sibling school leaf in the same tenant', () => {
  /** A store that answers only for rows owned by SCOPE's leaf, as the predicate would. */
  function leafOwnedStore() {
    const prisma = mockPrisma();
    const owned = (args: { where: { organization_id?: string } }) =>
      args.where.organization_id === SCOPE.organizationId;
    prisma.extra_curricular_activities.findFirst.mockImplementation(
      (args: { where: { organization_id?: string } }) =>
        Promise.resolve(owned(args) ? { id: ACTIVITY_ID } : null),
    );
    prisma.activity_participation_records.findFirst.mockImplementation(
      (args: { where: { organization_id?: string } }) =>
        Promise.resolve(
          owned(args) ? { id: 'participation-1', status: 'enrolled' } : null,
        ),
    );
    return prisma;
  }

  it('FR-008: a sibling leaf of the same tenant cannot enrol into, or withdraw, another leaf record', async () => {
    const prisma = leafOwnedStore();
    const facts = grantingFacts();
    const service = await build(prisma, facts);

    await expect(
      service.enrolLearner(OTHER_LEAF, ACTOR, ACTIVITY_ID, enrolInput),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.withdrawParticipation(
        OTHER_LEAF,
        ACTOR,
        'participation-1',
        WITHDRAW_INTENT,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(OTHER_LEAF.tenantId).toBe(SCOPE.tenantId);
    expect(OTHER_LEAF.organizationId).not.toBe(SCOPE.organizationId);
    expect(facts.readConsent).not.toHaveBeenCalled();
    expect(prisma.activity_participation_records.create).not.toHaveBeenCalled();
    expect(
      prisma.activity_participation_records.updateMany,
    ).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-008: the same replay intent used from a sibling leaf finds nothing of the first leaf', async () => {
    const prisma = leafOwnedStore();
    const service = await build(prisma, grantingFacts());

    await expect(
      service.enrolLearner(OTHER_LEAF, ACTOR, ACTIVITY_ID, enrolInput),
    ).rejects.toBeInstanceOf(NotFoundException);
    for (const [args] of prisma.extra_curricular_activities.findFirst.mock
      .calls) {
      expect(args.where).toMatchObject({
        tenant_id: OTHER_LEAF.tenantId,
        organization_id: OTHER_LEAF.organizationId,
      });
    }
  });
});

describe('FR-009 replay-safe enrolment under a concurrent duplicate', () => {
  it('FR-009: a unique-key race on the same intent returns the original row exactly once', async () => {
    const prisma = mockPrisma();
    prisma.activity_participation_records.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'participation-1',
        activity_id: ACTIVITY_ID,
        learner_id: LEARNER_ID,
        period_id: PERIOD_ID,
        created_by: ACTOR,
      });
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const service = await build(prisma, grantingFacts());

    const row = await service.enrolLearner(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      enrolInput,
    );

    expect(row).toMatchObject({ id: 'participation-1' });
    expect(prisma.activity_participation_records.create).not.toHaveBeenCalled();
  });
});
