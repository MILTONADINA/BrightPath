import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AnalyticsOnboardingController } from './analytics-onboarding.controller';
import { AnalyticsOnboardingStateService } from './analytics-onboarding-state.service';
import { StatsService } from './stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';

const body = {
  persona: 'school_admin',
  current_step: 1,
  total_steps: 3,
  completed_steps: [0],
  skipped_steps: [],
  correlation_id: '6f1c2a52-3b0e-4c7d-9f55-0b6d1c0a9e11',
  metadata: { source: 'wizard' },
};

/** POST /analytics/onboarding/state through the real ValidationPipe and service. */
describe('POST /analytics/onboarding/state', () => {
  let app: INestApplication;
  let user: Record<string, unknown>;
  const prisma = {
    $queryRaw: jest.fn(),
    onboarding_state: { findFirst: jest.fn() },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AnalyticsOnboardingController],
      providers: [
        AnalyticsOnboardingStateService,
        { provide: PrismaService, useValue: prisma },
        { provide: StatsService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest().user = user;
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => {
    user = { sub: 'u1', userId: 'u1', tenant_id: 't1' };
    prisma.$queryRaw.mockReset().mockResolvedValue([{ id: 'row-1' }]);
    prisma.onboarding_state.findFirst.mockReset();
  });

  const post = (payload: object) =>
    request(app.getHttpServer())
      .post('/analytics/onboarding/state')
      .send(payload);

  it('persists a valid body with the JWT identity, ignoring any client tenant', async () => {
    const res = await post(body).expect(201);
    expect(res.body).toEqual({ id: 'row-1' });
    expect(prisma.$queryRaw.mock.calls[0][0].values.slice(0, 3)).toEqual([
      'u1',
      't1',
      'school_admin',
    ]);
  });

  it.each([
    ['a client tenant_id', { ...body, tenant_id: 'evil' }],
    ['a fractional step', { ...body, current_step: 1.5 }],
    ['duplicate completed steps', { ...body, completed_steps: [1, 1] }],
    ['an unknown persona', { ...body, persona: 'teacher' }],
    ['a step beyond total_steps', { ...body, completed_steps: [3] }],
    ['a NUL in metadata', { ...body, metadata: { k: '\u0000' } }],
  ])('rejects %s with 400 before any SQL runs', async (_name, payload) => {
    await post(payload).expect(400);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('401s without a user id and 403s without a tenant, before any SQL', async () => {
    user = { tenant_id: 't1' };
    await post(body).expect(401);
    user = { sub: 'u1' };
    await post(body).expect(403);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('409s when the row belongs to another tenant', async () => {
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.onboarding_state.findFirst.mockResolvedValue(null);
    await post(body).expect(409);
  });
});
