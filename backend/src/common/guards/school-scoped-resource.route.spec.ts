import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { EnrollmentsController } from '../../enrollments/enrollments.controller';
import { EnrollmentsService } from '../../enrollments/enrollments.service';
import { PrismaService } from '../../prisma/prisma.service';
import { StudentsController } from '../../students/students.controller';
import { StudentsService } from '../../students/students.service';
import { matches, type Row } from '../testing/in-memory-where';

/**
 * INV-TENANCY-013, controller level: the guard is wired on the ROUTE, not just
 * unit-correct. A real HTTP request to a sibling-school student must be a 404
 * and must never reach the service; the own-school request must.
 */
const A = 'tenant-a';
const OWN = '00000000-0000-4000-8000-000000000001';
const SIBLING = '00000000-0000-4000-8000-000000000002';
const FOREIGN = '00000000-0000-4000-8000-000000000003';
const YEAR = '00000000-0000-4000-8000-0000000000a1';
const SECTION = '00000000-0000-4000-8000-0000000000b1';

const rows: Row[] = [
  { id: OWN, tenant_id: A, organization_id: 's1', deleted_at: null },
  { id: SIBLING, tenant_id: A, organization_id: 's2', deleted_at: null },
  {
    id: FOREIGN,
    tenant_id: 'tenant-b',
    organization_id: 'sb',
    deleted_at: null,
  },
];

describe('school scope guards run on the real routes', () => {
  let app: INestApplication;
  const enrollments = { checkExisting: jest.fn().mockResolvedValue(null) };
  const students = { findOne: jest.fn().mockResolvedValue({ id: OWN }) };

  beforeAll(async () => {
    const prisma = {
      students: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            rows.find((row) => matches(row, where)) ?? null,
        ),
      },
    };
    const module = await Test.createTestingModule({
      controllers: [EnrollmentsController, StudentsController],
      providers: [
        { provide: EnrollmentsService, useValue: enrollments },
        { provide: StudentsService, useValue: students },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = { sub: 'u1', tenant_id: A };
          req.organizationScope = {
            tenantWide: false,
            organizationIds: ['s1'],
          };
          req.authorizedRoles = ['admin'];
          req.authorizedRoleRows = [{ role: 'admin', organization_id: 's1' }];
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    // The same options as app-setup.ts, so DTO validation is part of the route.
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  const check = (studentId: string) =>
    request(app.getHttpServer()).get('/enrollments/check').query({
      studentId,
      classSectionId: SECTION,
      academicYearId: YEAR,
    });

  it('GET /enrollments/check?studentId=<sibling school> is 404 and never reaches the service', async () => {
    await check(SIBLING).expect(404);
    expect(enrollments.checkExisting).not.toHaveBeenCalled();
  });

  it('GET /enrollments/check?studentId=<other tenant> is 404 and never reaches the service', async () => {
    await check(FOREIGN).expect(404);
    expect(enrollments.checkExisting).not.toHaveBeenCalled();
  });

  it('GET /enrollments/check?studentId=<own school> reaches the service', async () => {
    await check(OWN).expect(200);
    expect(enrollments.checkExisting).toHaveBeenCalledTimes(1);
  });

  it('GET /enrollments/check wires the tenant and the reader school scope into the service', async () => {
    await check(OWN).expect(200);
    expect(enrollments.checkExisting).toHaveBeenCalledWith(
      A,
      {
        userId: expect.any(String),
        organizationScope: { tenantWide: false, organizationIds: ['s1'] },
        authorizedRoleRows: [{ role: 'admin', organization_id: 's1' }],
      },
      OWN,
      SECTION,
      YEAR,
      undefined,
    );
  });

  it.each([
    ['a non-uuid studentId', { studentId: 'nope' }],
    ['a missing studentId', {}],
    ['an unknown status', { studentId: OWN, status: 'bogus' }],
  ])(
    'GET /enrollments/check with %s is a 400 and never reaches the service',
    async (_label, extra) => {
      await request(app.getHttpServer())
        .get('/enrollments/check')
        .query({ classSectionId: SECTION, academicYearId: YEAR, ...extra })
        .expect(400);
      expect(enrollments.checkExisting).not.toHaveBeenCalled();
    },
  );

  it('GET /students/:id of a sibling-school student is 404 and never reaches the service', async () => {
    await request(app.getHttpServer()).get(`/students/${SIBLING}`).expect(404);
    expect(students.findOne).not.toHaveBeenCalled();
  });

  it('GET /students/:id of an own-school student reaches the service', async () => {
    await request(app.getHttpServer()).get(`/students/${OWN}`).expect(200);
    expect(students.findOne).toHaveBeenCalledTimes(1);
  });
});
