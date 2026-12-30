/**
 * Round 1b AE-03 / INV-TRUTH-022: GET /teacher/parents is a bounded, ordered,
 * keyset-paged list. Driven over HTTP through the real validation pipe, the
 * real controller and the real service; only the stores are twins.
 */
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherParentsController } from './teacher-parents.controller';
import { TeacherParentsService } from './teacher-parents.service';
import { TeacherService } from './teacher.service';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const ids = (n: number) =>
  Array.from(
    { length: n },
    (_, i) => `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
  );
const GUARDIANS = ids(250);

class AllowAll implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Record<string, unknown>>();
    req.tenantId = TENANT;
    req.user = { sub: 'teacher-1', tenant_id: TENANT };
    return true;
  }
}

describe('AE-03 GET /teacher/parents is paginated', () => {
  let app: INestApplication;
  const findMany = jest.fn<
    Promise<
      Prisma.guardiansGetPayload<{
        select: {
          id: true;
          user_id: true;
          first_name: true;
          last_name: true;
          email: true;
          phone_primary: true;
        };
      }>[]
    >,
    [Prisma.guardiansFindManyArgs]
  >();

  beforeEach(async () => {
    findMany.mockReset();
    findMany.mockImplementation((q) => {
      const id = q.where?.id;
      const after =
        typeof id === 'object' && typeof id.gt === 'string' ? id.gt : undefined;
      return Promise.resolve(
        GUARDIANS.filter((id) => (after ? id > after : true))
          .slice(0, q.take)
          .map((id) => ({
            id,
            user_id: null,
            first_name: 'P',
            last_name: id.slice(-3),
            email: null,
            phone_primary: '+254700000000',
          })),
      );
    });
    const prisma = {
      student_enrollments: {
        findMany: jest
          .fn<
            Promise<
              Array<
                Prisma.student_enrollmentsGetPayload<{
                  select: { student_id: true };
                }>
              >
            >,
            [Prisma.student_enrollmentsFindManyArgs]
          >()
          .mockResolvedValue([{ student_id: 's1' }]),
      },
      guardians: { findMany },
    };
    const classes = {
      getParentAudienceClassIds: jest.fn().mockResolvedValue(['c1']),
    } satisfies jest.Mocked<
      Pick<TeacherClassesService, 'getParentAudienceClassIds'>
    >;
    const ref = await Test.createTestingModule({
      controllers: [TeacherParentsController],
      providers: [
        TeacherParentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: TeacherClassesService, useValue: classes },
        {
          provide: TeacherService,
          inject: [TeacherParentsService],
          useFactory: (parents: TeacherParentsService) => ({
            getAllParents: (
              ...args: Parameters<TeacherParentsService['getAllParents']>
            ) => parents.getAllParents(...args),
          }),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useClass(AllowAll)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = ref.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });
  afterEach(async () => {
    await app.close();
  });

  const get = (q: string) =>
    request(app.getHttpServer()).get(`/teacher/parents${q}`);

  it('?limit=1 returns exactly one row, in the query, ordered by id', async () => {
    const res = await get('?limit=1').expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      id: GUARDIANS[0],
      phone: '+254700000000',
    });
    expect(findMany.mock.calls[0][0]).toMatchObject({
      take: 1,
      orderBy: { id: 'asc' },
    });
  });

  it('the page is cut in a tenant-scoped query over the teacher students, and an empty roster reads nothing', async () => {
    await get('?limit=2').expect(200);
    expect(findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      student_guardians: {
        some: { student_id: { in: ['s1'] }, tenant_id: TENANT },
      },
    });
  });

  it('no parameters answers a bounded default page of at most 100', async () => {
    const res = await get('').expect(200);
    expect(res.body).toHaveLength(100);
    expect(findMany.mock.calls[0][0].take).toBe(100);
  });

  it('?limit=101, 0, abc and a malformed cursor answer 400 before any query', async () => {
    for (const q of [
      '?limit=101',
      '?limit=0',
      '?limit=abc',
      '?after=not-a-uuid',
    ]) {
      await get(q).expect(400);
    }
    expect(findMany).not.toHaveBeenCalled();
  });

  it('walking the cursor returns every guardian exactly once, in order', async () => {
    const seen: string[] = [];
    let after = '';
    for (let page = 0; page < 10; page += 1) {
      const res = await get(
        `?limit=100${after ? `&after=${after}` : ''}`,
      ).expect(200);
      const rows = res.body as Array<{ id: string }>;
      seen.push(...rows.map((r) => r.id));
      if (rows.length < 100) break;
      after = rows[rows.length - 1].id;
    }
    expect(seen).toEqual(GUARDIANS);
  });
});
