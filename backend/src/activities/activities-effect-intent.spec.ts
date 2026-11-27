import { readFileSync } from 'fs';
import { resolve } from 'path';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ActivitiesRecordsService } from './activities-records.service';
import { ACTIVITY_FACTS_PORT } from './activities-facts.port';
import { EFFECT_CARDINALITY_KEY } from './activities-operations';
import { ActivitiesRecordsController } from './activities-records.controller';
import { ActivitiesEventScheduleController } from './activities-event-schedule.controller';
import { ActivitiesSessionActionsController } from './activities-session-actions.controller';
import { ActivitiesSportsWritesController } from './activities-sports-writes.controller';
import { WithdrawParticipationDto } from './dto/activity-records.dto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTOR,
  SCOPE,
  WITHDRAW_INTENT,
  grantingFacts,
  mockPrisma,
} from './testing/activities-behaviour.fixtures';

async function build(prisma: ReturnType<typeof mockPrisma>) {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      ActivitiesRecordsService,
      { provide: PrismaService, useValue: prisma },
      { provide: ACTIVITY_FACTS_PORT, useValue: grantingFacts() },
    ],
  }).compile();
  return module.get(ActivitiesRecordsService);
}

async function errorOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected rejection');
}

const PARTICIPATION_ID = 'participation-1';

type CatalogueOp = {
  id: string;
  method: string;
  owning_module: string;
  effect_cardinality?: string;
};

describe('FR-009 effect cardinality declaration', () => {
  it('FR-009: every activity controller that writes declares ZERO_OR_ONE at class level', () => {
    for (const controller of [
      ActivitiesRecordsController,
      ActivitiesEventScheduleController,
      ActivitiesSessionActionsController,
      ActivitiesSportsWritesController,
    ]) {
      expect(Reflect.getMetadata(EFFECT_CARDINALITY_KEY, controller)).toBe(
        'ZERO_OR_ONE',
      );
    }
  });

  it('FR-009: the committed catalogue marks every mutating activities route ZERO_OR_ONE and no read route', () => {
    const catalogue = JSON.parse(
      readFileSync(
        resolve(__dirname, '../../operation-catalogue.json'),
        'utf8',
      ),
    ) as { operations: CatalogueOp[] };
    const activity = catalogue.operations.filter(
      (op) => op.owning_module === 'activities',
    );
    const mutating = activity.filter((op) => op.method !== 'GET');
    expect(mutating.length).toBeGreaterThan(0);
    for (const op of mutating) {
      expect({ id: op.id, effect: op.effect_cardinality }).toEqual({
        id: op.id,
        effect: 'ZERO_OR_ONE',
      });
    }
    for (const op of activity.filter((o) => o.method === 'GET')) {
      expect({ id: op.id, effect: op.effect_cardinality }).toEqual({
        id: op.id,
        effect: undefined,
      });
    }
  });
});

describe('FR-009 participation withdrawal bound to withdraw_intent_id', () => {
  it('FR-009: a withdraw request without intent_id is refused by the DTO', async () => {
    const errors = await validate(
      plainToInstance(WithdrawParticipationDto, {}),
    );
    expect(errors.map((e) => e.property)).toContain('intent_id');
  });

  it('FR-009: a retry of a committed withdrawal with the same intent replays it and writes nothing', async () => {
    const prisma = mockPrisma();
    prisma.activity_participation_records.findFirst.mockResolvedValue({
      id: PARTICIPATION_ID,
      status: 'withdrawn',
      withdraw_intent_id: WITHDRAW_INTENT,
    });
    const service = await build(prisma);

    const row = await service.withdrawParticipation(
      SCOPE,
      ACTOR,
      PARTICIPATION_ID,
      WITHDRAW_INTENT,
    );

    expect(row).toMatchObject({ withdraw_intent_id: WITHDRAW_INTENT });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(
      prisma.activity_participation_records.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('FR-009: a different intent on a withdrawn participation answers 409 and writes nothing', async () => {
    const prisma = mockPrisma();
    prisma.activity_participation_records.findFirst.mockResolvedValue({
      id: PARTICIPATION_ID,
      status: 'withdrawn',
      withdraw_intent_id: 'intent-withdraw-00',
    });
    const service = await build(prisma);

    const error = await errorOf(
      service.withdrawParticipation(
        SCOPE,
        ACTOR,
        PARTICIPATION_ID,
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

  it('FR-009: a withdrawal intent already bound to another participation answers ACTIVITY.INTENT.CONFLICT', async () => {
    const prisma = mockPrisma();
    prisma.activity_participation_records.findFirst.mockResolvedValue({
      id: PARTICIPATION_ID,
      status: 'enrolled',
      withdraw_intent_id: null,
    });
    prisma.activity_participation_records.updateMany.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const service = await build(prisma);

    const error = await errorOf(
      service.withdrawParticipation(
        SCOPE,
        ACTOR,
        PARTICIPATION_ID,
        WITHDRAW_INTENT,
      ),
    );

    expect((error as DomainException).code).toBe(
      ErrorCode.ACTIVITY_INTENT_CONFLICT,
    );
  });
});
