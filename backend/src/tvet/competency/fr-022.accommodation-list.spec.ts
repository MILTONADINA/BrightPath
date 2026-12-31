/**
 * BP-TVET-ACCOMMODATION-READ-001 (feature 91 FR-022): the accommodation list,
 * over HTTP through the real grant guard and reader (FR-023). Only
 * authentication is stood in.
 */
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
  Type,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { map } from 'rxjs';
import request from 'supertest';
import {
  projectResponse,
  RESPONSE_DTO_KEY,
} from '../../common/validation/response-projection';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { matches } from '../../auth/role-grants/role-grants.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { TvetCompetencyAccommodationsController } from '../tvet-competency-accommodations.controller';
import { TvetAccommodationGrantGuard } from './tvet-accommodation-grant.guard';
import { TvetCompetencyAccommodationsService } from './tvet-competency-accommodations.service';

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = id(1);
const SCHOOL = id(2);
const SIBLING = id(3);
const LEARNER = id(4);
const UNIT = id(5);
const ADMIN = id(6);
const GRANT_ONLY = id(7);
const HOLDER = id(12);
const grantRow = (user: string, over: Record<string, unknown>) => ({
  id: `${user}-${String(over.role)}`,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: user,
  status: 'ACTIVE',
  effective_from: new Date(0),
  effective_to: null,
  ...over,
});
const named = (user: string, operation: string) =>
  grantRow(user, {
    role: null,
    delegable: false,
    operations: [operation],
    mfa_condition: 'REQUIRED',
  });
const GRANTS = [
  ...[GRANT_ONLY, HOLDER].map((user) => grantRow(user, { role: 'teacher' })),
  // An unrelated named grant, and the read grant.
  named(GRANT_ONLY, 'tvet.certification_rule.read'),
  named(HOLDER, 'tvet.accommodation.read'),
];
const QUERY = {
  organization_id: SCHOOL,
  student_id: LEARNER,
  unit_version_id: UNIT,
};

const row = { id: id(8), accommodation_key: 'oral-alt', withdrawn: false };

describe('FR-022 accommodation list', () => {
  let app: INestApplication;
  const findMany = jest.fn().mockResolvedValue([row]);
  const findAnchor = jest.fn();
  const findStudent = jest.fn();

  beforeAll(async () => {
    const prisma = {
      access_grants: {
        findMany: ({ where }: { where: Record<string, unknown> }) => {
          const has = /"has":"([^"]+)"/.exec(JSON.stringify(where))?.[1];
          return Promise.resolve(
            GRANTS.filter(
              (row) =>
                matches(row, where) &&
                (!has ||
                  !('operations' in row) ||
                  (row.operations as string[]).includes(has)),
            ),
          );
        },
      },
      access_grant_revocations: { findMany: () => Promise.resolve([]) },
      organizations: {
        findFirst: ({ where }: { where: { AND: [{ id: string }] } }) =>
          Promise.resolve(where.AND[0].id === SCHOOL ? { id: SCHOOL } : null),
      },
      profiles: { findFirst: () => Promise.resolve({ archived_at: null }) },
      students: { findFirst: findStudent },
      competency_accommodations: { findMany, findFirst: findAnchor },
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [TvetCompetencyAccommodationsController],
      providers: [
        TvetCompetencyAccommodationsService,
        TvetAccommodationGrantGuard,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{
            headers: Record<string, string>;
            user?: object;
          }>();
          const sub = req.headers['x-actor'];
          req.user = { sub, tenant_id: TENANT };
          attachSnapshot(req, {
            kind: 'request',
            subjectId: sub,
            mfa: { sessionProven: true },
          } as never);
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    // The production interceptor's FR-006 projection, without its envelope.
    app.useGlobalInterceptors({
      intercept: (context, next) =>
        next.handle().pipe(
          map((data: unknown) => {
            const dto = Reflect.getMetadata(
              RESPONSE_DTO_KEY,
              context.getHandler(),
            ) as Type<unknown> | undefined;
            return dto ? projectResponse(dto, data) : data;
          }),
        ),
    });
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    findMany.mockClear();
    findAnchor.mockReset().mockResolvedValue(null);
    findStudent.mockReset().mockResolvedValue({ id: LEARNER });
  });

  const get = (actor: string, query: Record<string, unknown> = QUERY) =>
    request(app.getHttpServer())
      .get('/tvet/accommodations')
      .set('x-actor', actor)
      .query(query);

  it('BP-TVET-ACCOMMODATION-READ-AC-001 refuses a person holding only an unrelated stored grant', async () => {
    const res = await get(GRANT_ONLY).expect(403);
    expect(res.body.code).toBe('OPERATION.NOT_PERMITTED');
    expect(findMany).not.toHaveBeenCalled();
  });

  it('BP-TVET-ACCOMMODATION-READ-AC-001 refuses a person with no grant of this pair', async () => {
    const res = await get(ADMIN).expect(403);
    expect(res.body.code).toBe('OPERATION.NOT_PERMITTED');
    expect(findMany).not.toHaveBeenCalled();
  });

  describe('read behaviour for a holder of the read grant', () => {
    it('reads one learner and unit version of one school as a keyset page', async () => {
      const second = { ...row, id: id(10) };
      findMany.mockResolvedValueOnce([row, second]);
      const res = await get(HOLDER, { ...QUERY, limit: 1 }).expect(200);
      expect(res.body).toEqual({
        data: [row],
        pagination: 'LIVE_KEYSET',
        limit: 1,
        next_cursor: row.id,
      });
      const where = {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER,
        unit_version_id: UNIT,
      };
      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where, take: 2 }),
      );
      expect(findMany.mock.calls[0][0].select.request_digest).toBeUndefined();
    });

    it('a cursor outside the learner, unit version and school is not found', async () => {
      await get(HOLDER, { ...QUERY, cursor: id(11) }).expect(404);
      expect(findAnchor).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: TENANT,
            organization_id: SCHOOL,
            student_id: LEARNER,
            unit_version_id: UNIT,
            id: id(11),
          },
        }),
      );
      expect(findMany).not.toHaveBeenCalled();
    });

    it('a school the caller does not cover is not found', async () => {
      await get(HOLDER, {
        ...QUERY,
        organization_id: SIBLING,
      }).expect(403);
      expect(findMany).not.toHaveBeenCalled();
    });

    it('a learner outside the school is not found', async () => {
      findStudent.mockResolvedValue(null);
      const res = await get(HOLDER).expect(404);
      expect(res.body.message).toBe('Not found');
      expect(findMany).not.toHaveBeenCalled();
    });

    it('refuses a missing learner, a page above 100 and an offset', async () => {
      await get(HOLDER, {
        organization_id: SCHOOL,
        unit_version_id: UNIT,
      }).expect(400);
      await get(HOLDER, { ...QUERY, limit: 101 }).expect(400);
      await get(HOLDER, { ...QUERY, page: 2 }).expect(400);
      expect(findMany).not.toHaveBeenCalled();
    });
  });
});
