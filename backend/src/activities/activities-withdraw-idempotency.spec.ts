import {
  Body,
  Controller,
  INestApplication,
  Param,
  Post,
  Req,
  ValidationPipe,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import type { Request } from 'express';
import request = require('supertest');
import { ActivitiesRecordsService } from './activities-records.service';
import { ACTIVITY_FACTS_PORT } from './activities-facts.port';
import { WithdrawParticipationDto } from './dto/activity-records.dto';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../prisma/prisma.service';
import {
  ACTOR,
  SCOPE,
  WITHDRAW_INTENT,
  grantingFacts,
  mockPrisma,
} from './testing/activities-behaviour.fixtures';

/**
 * FR-009 (INV-CONC-008, API-OP-AC-001): the withdraw route runs behind the
 * shared IdempotencyInterceptor. Same Idempotency-Key + same body replays the
 * first result without re-running the withdrawal; the same key with a different
 * body is refused with IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.
 *
 * The controller below mirrors the production route shape
 * (POST participations/:id/withdraw, WithdrawParticipationDto body) and calls
 * the real ActivitiesRecordsService; the production controller's tenant scope
 * resolution is not exercised here.
 */

const PARTICIPATION_ID = '9b1d2c3e-4f5a-4b6c-8d7e-0f1a2b3c4d5e';
const OTHER_INTENT = 'intent-withdraw-02';
const ROUTE = `/activities/participations/${PARTICIPATION_ID}/withdraw`;

@Controller('activities')
class WithdrawRouteProbeController {
  constructor(private readonly records: ActivitiesRecordsService) {}

  @Post('participations/:id/withdraw')
  withdraw(
    @Param('id') id: string,
    @Body() dto: WithdrawParticipationDto,
    @Req() req: Request,
  ) {
    return this.records.withdrawParticipation(
      SCOPE,
      req.user?.sub ?? ACTOR,
      id,
      dto.intent_id,
    );
  }
}

type StoredRow = {
  key: string;
  response: unknown;
  expires_at?: Date;
  tenant_id?: string | null;
  method?: string;
  path?: string;
};

/** In-memory `idempotency_keys` table with the unique-key semantics the interceptor relies on. */
function idempotencyTable() {
  const rows = new Map<string, StoredRow>();
  return {
    rows,
    create: jest.fn(({ data }: { data: StoredRow }) => {
      if (rows.has(data.key)) {
        return Promise.reject(
          Object.assign(new Error('unique'), { code: 'P2002' }),
        );
      }
      rows.set(data.key, { ...data });
      return Promise.resolve(data);
    }),
    findFirst: jest.fn(({ where }: { where: { key: string } }) =>
      Promise.resolve(rows.get(where.key) ?? null),
    ),
    update: jest.fn(
      ({
        where,
        data,
      }: {
        where: { key: string };
        data: Partial<StoredRow>;
      }) => {
        const row = rows.get(where.key);
        if (!row) return Promise.reject(new Error('not found'));
        rows.set(where.key, { ...row, ...data });
        return Promise.resolve(rows.get(where.key));
      },
    ),
    updateMany: jest.fn(() => Promise.resolve({ count: 0 })),
    deleteMany: jest.fn(() => Promise.resolve({ count: 0 })),
  };
}

describe('BPA-ACTIVITIES FR-009 withdraw idempotency binding', () => {
  let app: INestApplication;
  const idempotency = idempotencyTable();
  let prisma: ReturnType<typeof mockPrisma> & {
    idempotency_keys: ReturnType<typeof idempotencyTable>;
  };

  beforeAll(async () => {
    const base = mockPrisma();
    prisma = { ...base, idempotency_keys: idempotency };

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [WithdrawRouteProbeController],
      providers: [
        ActivitiesRecordsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ACTIVITY_FACTS_PORT, useValue: grantingFacts() },
        { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.use((req: Request, _res: unknown, next: () => void) => {
      // Test-only actor switch: stands in for the authenticated principal.
      const probe = req.headers['x-probe-actor'];
      const actor = typeof probe === 'string' ? probe : ACTOR;
      req.user = { sub: actor, userId: actor, tenant_id: SCOPE.tenantId };
      next();
    });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    idempotency.rows.clear();
    const participations = prisma.activity_participation_records;
    participations.updateMany.mockReset();
    participations.updateMany.mockResolvedValue({ count: 1 });
    participations.findFirst.mockReset();
    participations.findFirst
      .mockResolvedValueOnce({
        id: PARTICIPATION_ID,
        tenant_id: SCOPE.tenantId,
        organization_id: SCOPE.organizationId,
        status: 'active',
        withdraw_intent_id: null,
      })
      .mockResolvedValue({
        id: PARTICIPATION_ID,
        tenant_id: SCOPE.tenantId,
        organization_id: SCOPE.organizationId,
        status: 'withdrawn',
        withdraw_intent_id: WITHDRAW_INTENT,
      });
  });

  it('FR-009: same Idempotency-Key and same body replays the first result without re-running the withdrawal', async () => {
    const first = await request(app.getHttpServer())
      .post(ROUTE)
      .set('x-idempotency-key', WITHDRAW_INTENT)
      .send({ intent_id: WITHDRAW_INTENT });
    expect(first.status).toBe(201);

    const second = await request(app.getHttpServer())
      .post(ROUTE)
      .set('x-idempotency-key', WITHDRAW_INTENT)
      .send({ intent_id: WITHDRAW_INTENT });

    expect(second.status).toBe(201);
    expect(second.body).toEqual(first.body);
    expect(
      prisma.activity_participation_records.updateMany,
    ).toHaveBeenCalledTimes(1);
  });

  it('FR-009: same Idempotency-Key with a different body is refused with IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST', async () => {
    const first = await request(app.getHttpServer())
      .post(ROUTE)
      .set('x-idempotency-key', WITHDRAW_INTENT)
      .send({ intent_id: WITHDRAW_INTENT });
    expect(first.status).toBe(201);

    const replay = await request(app.getHttpServer())
      .post(ROUTE)
      .set('x-idempotency-key', WITHDRAW_INTENT)
      .send({ intent_id: OTHER_INTENT });

    expect(replay.status).toBe(409);
    expect(replay.body).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(
      prisma.activity_participation_records.updateMany,
    ).toHaveBeenCalledTimes(1);
  });

  it('INV-CONC-002 FR-009: the durable idempotency marker is reserved before the withdrawal write, and an unreservable marker refuses the request with no write', async () => {
    const first = await request(app.getHttpServer())
      .post(ROUTE)
      .set('idempotency-key', WITHDRAW_INTENT)
      .send({ intent_id: WITHDRAW_INTENT });
    expect(first.status).toBe(201);
    const reserveOrder = idempotency.create.mock.invocationCallOrder[0];
    const effectOrder =
      prisma.activity_participation_records.updateMany.mock
        .invocationCallOrder[0];
    expect(reserveOrder).toBeLessThan(effectOrder);
    // The PENDING marker was durable before the effect; it is now completed.
    const stored = [...idempotency.rows.values()][0];
    expect(stored.tenant_id).toBe(SCOPE.tenantId);
    expect(stored.response).toMatchObject({ __idempotencyVersion: 2 });

    jest.clearAllMocks();
    idempotency.create.mockRejectedValueOnce(new Error('storage down'));
    const refused = await request(app.getHttpServer())
      .post(ROUTE)
      .set('idempotency-key', 'intent-withdraw-03')
      .send({ intent_id: 'intent-withdraw-03' });

    expect(refused.status).toBe(503);
    expect(refused.body).toMatchObject({
      code: 'IDEMPOTENCY_STORAGE_UNAVAILABLE',
    });
    expect(
      prisma.activity_participation_records.updateMany,
    ).not.toHaveBeenCalled();
    expect(
      prisma.activity_participation_records.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('INV-CONC-008 FR-009: another actor reusing the same key and body is refused as a different request, never handed the prior withdrawal', async () => {
    const first = await request(app.getHttpServer())
      .post(ROUTE)
      .set('idempotency-key', WITHDRAW_INTENT)
      .send({ intent_id: WITHDRAW_INTENT });
    expect(first.status).toBe(201);

    const otherActor = await request(app.getHttpServer())
      .post(ROUTE)
      .set('idempotency-key', WITHDRAW_INTENT)
      .set('x-probe-actor', 'actor-coordinator-2')
      .send({ intent_id: WITHDRAW_INTENT });

    expect(otherActor.status).toBe(409);
    expect(otherActor.body).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(otherActor.body).not.toEqual(first.body);
    expect(
      prisma.activity_participation_records.updateMany,
    ).toHaveBeenCalledTimes(1);
  });
});
