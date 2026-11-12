import {
  BadRequestException,
  ConflictException,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
import { PublishRecognitionAwardDto } from './dto/recognition.dto';
import { RecognitionAwardsService } from './recognition-awards.service';
import { RecognitionController } from './recognition.controller';
import { RecognitionPrismaStore } from './recognition-prisma.store';

/**
 * FR-009 (feature 63): publishing a recognition through POST /recognition/awards
 * needs a current approved definition and current consent for the exact
 * audience. These tests run the real controller, awards service and Prisma store
 * (mocked client): no flag, ranking rule, stale consent or unapproved rule can
 * write an award. The consent source is not modelled until LB-08 (P3), so the
 * production store reports consent as stale.
 */
describe('FR-009 publication through the award route', () => {
  const STUDENT = '81000000-0000-4000-8000-000000000001';
  const DEFINITION = '82000000-0000-4000-8000-000000000001';
  const INTENT = '6f1c2a3e-9b7d-4c1e-8a55-0d2f7e9b1a10';
  const AWARDER = 'awarder-1';
  const req = {
    user: { sub: AWARDER, tenant_id: 'tenant-1' },
    capabilityGrants: {
      'recognition.award.publish': {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    },
  } as never;
  const body = {
    intent_id: INTENT,
    definitionId: DEFINITION,
    studentRef: STUDENT,
  };

  function definition(overrides: Record<string, unknown> = {}) {
    return {
      id: DEFINITION,
      created_by: 'creator-1',
      approved_by: 'approver-1',
      alt_text: 'Gold badge with an open book',
      consent_ref: 'consent-2026-term1',
      effective_from: new Date('2020-01-01T00:00:00Z'),
      effective_to: null,
      criteria_kind: 'milestone',
      ...overrides,
    };
  }

  function build(row: Record<string, unknown> | null) {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: STUDENT, organization_id: 'school-a' }),
      },
      recognition_definitions: { findFirst: jest.fn().mockResolvedValue(row) },
      recognition_awards: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    const awards = new RecognitionAwardsService(
      new RecognitionPrismaStore(prisma as never),
    );
    return {
      controller: new RecognitionController(awards, prisma as never),
      prisma,
    };
  }

  function expectNoAward(prisma: ReturnType<typeof build>['prisma']) {
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.recognition_awards.create).not.toHaveBeenCalled();
  }

  it('FR-009 denies publication with stale consent as CONSENT_STALE and writes no award', async () => {
    const { controller, prisma } = build(definition());
    const failure = await controller
      .publishAward(body as never, req)
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ConflictException);
    expect((failure as ConflictException).getResponse()).toEqual({
      code: 'CONSENT_STALE',
    });
    expectNoAward(prisma);
  });

  it('FR-009 denies an unapproved definition with DEFINITION_NOT_APPROVED', async () => {
    const { controller, prisma } = build(definition({ approved_by: null }));
    const failure = await controller
      .publishAward(body as never, req)
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(UnprocessableEntityException);
    expect((failure as UnprocessableEntityException).getResponse()).toEqual({
      code: 'DEFINITION_NOT_APPROVED',
    });
    expectNoAward(prisma);
  });

  it('FR-009 denies a definition the awarder approved themself (separation of duties)', async () => {
    const { controller, prisma } = build(definition({ approved_by: AWARDER }));
    await expect(
      controller.publishAward(body as never, req),
    ).rejects.toMatchObject({ response: { code: 'DEFINITION_NOT_APPROVED' } });
    expectNoAward(prisma);
  });

  it('FR-009 denies a missing definition without reading consent', async () => {
    const { controller, prisma } = build(null);
    await expect(
      controller.publishAward(body as never, req),
    ).rejects.toMatchObject({ response: { code: 'DEFINITION_NOT_APPROVED' } });
    expectNoAward(prisma);
  });

  it.each(['leaderboard', 'rank', 'ordinal', 'streak', 'points_rank'])(
    'FR-009 denies a %s ranking rule even when approved',
    async (criteriaKind) => {
      const { controller, prisma } = build(
        definition({ criteria_kind: criteriaKind }),
      );
      await expect(
        controller.publishAward(body as never, req),
      ).rejects.toMatchObject({ response: { code: 'RANKING_FORBIDDEN' } });
      expectNoAward(prisma);
    },
  );

  it('FR-009 reads the definition under the learner school and tenant', async () => {
    const { controller, prisma } = build(definition());
    await controller.publishAward(body as never, req).catch(() => undefined);
    expect(prisma.recognition_definitions.findFirst).toHaveBeenCalledWith({
      where: {
        id: DEFINITION,
        tenant_id: 'tenant-1',
        organization_id: 'school-a',
      },
    });
  });

  it('FR-009 refuses a legacy is_public flag in the request body', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    await expect(
      pipe.transform(
        { ...body, is_public: true },
        { type: 'body', metatype: PublishRecognitionAwardDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
