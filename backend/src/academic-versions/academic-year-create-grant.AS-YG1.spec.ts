import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AcademicYearsService } from '../academic/academic-years.service';
import {
  ADMIN,
  SCHOOL_A,
  STAFF,
  TENANT_A,
  grantStoreFake,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicYearCreateController } from './academic-year-create.controller';

// Real controller, SchoolCapabilityGuard, validation and service. Only the
// session (SupabaseGuard) and persistence are synthetic.
const YEAR = 'd0000000-0000-4000-8000-000000000001';
const BODY = {
  intent_id: 'e0000000-0000-4000-8000-000000000001',
  name: '2027',
  start_date: '2027-01-01',
  end_date: '2027-12-31',
};

describe('AS-YG1 POST /academic/calendar-years on a school grant', () => {
  let app: INestApplication;
  let store: ReturnType<typeof grantStoreFake>;
  const db = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: SCHOOL_A }]),
    $transaction: jest.fn(),
    academic_years: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({
        id: YEAR,
        name: BODY.name,
        start_date: new Date(BODY.start_date),
        end_date: new Date(BODY.end_date),
        is_current: false,
      }),
    },
    academic_effect_intents: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
  };
  const prisma = new PrismaService();

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AcademicYearCreateController],
      providers: [
        AcademicYearsService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: STAFF,
            tenant_id: TENANT_A,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });
  afterAll(async () => app.close());

  beforeEach(() => {
    jest.clearAllMocks();
    store = grantStoreFake();
    Object.assign(prisma, store, db);
    db.$transaction.mockImplementation((fn: (tx: PrismaService) => unknown) =>
      fn(prisma),
    );
  });

  const create = () =>
    request(app.getHttpServer()).post('/academic/calendar-years').send(BODY);
  const grant = (role: string) =>
    seedGrant(store, { principal_id: STAFF, role, granted_by: ADMIN });

  it('admits a grant-only school administrator', async () => {
    grant('school_administrator');
    const response = await create();
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ id: YEAR, name: BODY.name });
    expect(db.academic_years.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenant_id: TENANT_A }),
      }),
    );
  });

  it.each([['no grant'], ['teacher']])('refuses %s', async (role) => {
    if (role === 'teacher') grant(role);
    expect((await create()).status).toBe(403);
    expect(db.academic_years.create).not.toHaveBeenCalled();
  });
});
