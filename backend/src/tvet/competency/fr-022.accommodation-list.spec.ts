/**
 * BP-TVET-ACCOMMODATION-READ-001 (feature 91 FR-022): the accommodation list,
 * over HTTP through the real RolesGuard. Only authentication is stood in.
 */
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import * as capabilities from '../../common/capabilities/tvet-competency.capabilities';
import { requestSnapshotPrisma } from '../../common/testing/request-snapshot-prisma.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { TvetCompetencyAccommodationsController } from '../tvet-competency-accommodations.controller';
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
    const prisma = requestSnapshotPrisma(TENANT, {
      user_roles: {
        findMany: ({ where }: { where: { user_id: string } }) =>
          Promise.resolve(
            where.user_id === ADMIN
              ? [{ role: 'admin', organization_id: SCHOOL }]
              : [],
          ),
      },
      access_grant_deliveries: { findMany: () => Promise.resolve([]) },
      platform_grant_revocations: { findMany: () => Promise.resolve([]) },
      // One live, unrelated school grant for GRANT_ONLY; nobody else holds any.
      access_grants: {
        findMany: ({
          where,
        }: {
          where: { user_id?: string; tenant_id?: string };
        }) =>
          Promise.resolve(
            where.user_id === GRANT_ONLY && where.tenant_id === TENANT
              ? [
                  {
                    id: id(9),
                    user_id: GRANT_ONLY,
                    tenant_id: TENANT,
                    organization_id: SCHOOL,
                    capability: 'BP-ENROLMENT-CREATE-001',
                    valid_from: new Date(0),
                    valid_until: null,
                  },
                ]
              : [],
          ),
      },
      organizations: {
        findFirst: () => Promise.resolve({ id: SCHOOL }),
        findMany: () => Promise.resolve([{ id: SCHOOL }]),
      },
      schools: { findMany: () => Promise.resolve([]) },
      students: { findFirst: findStudent },
      competency_accommodations: { findMany, findFirst: findAnchor },
    });
    const moduleRef = await Test.createTestingModule({
      controllers: [TvetCompetencyAccommodationsController],
      providers: [
        TvetCompetencyAccommodationsService,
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
          req.user = { sub: req.headers['x-actor'], tenant_id: TENANT };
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

  it('BP-TVET-ACCOMMODATION-READ-AC-001 refuses a role-label holder: no approver grant exists', async () => {
    const res = await get(ADMIN).expect(403);
    expect(JSON.stringify(res.body)).toContain('CAPABILITY_NOT_GRANTED');
    expect(findMany).not.toHaveBeenCalled();
  });

  describe('read behaviour, with the undecided approver grant stood in (not an admission proof)', () => {
    let grant: jest.SpyInstance;
    beforeEach(() => {
      grant = jest
        .spyOn(capabilities, 'assertTvetCompetencyCapability')
        .mockImplementation(() => undefined);
    });
    afterEach(() => grant.mockRestore());

    it('reads one learner and unit version of one school as a keyset page', async () => {
      const second = { ...row, id: id(10) };
      findMany.mockResolvedValueOnce([row, second]);
      const res = await get(ADMIN, { ...QUERY, limit: 1 }).expect(200);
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
      expect(grant).toHaveBeenCalledWith(
        'tvet.competency.accommodation.approve',
        expect.anything(),
      );
    });

    it('a cursor outside the learner, unit version and school is not found', async () => {
      await get(ADMIN, { ...QUERY, cursor: id(11) }).expect(404);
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
      const res = await get(ADMIN, {
        ...QUERY,
        organization_id: SIBLING,
      }).expect(404);
      expect(res.body.message).toBe('School not found');
      expect(findMany).not.toHaveBeenCalled();
    });

    it('a learner outside the school is not found', async () => {
      findStudent.mockResolvedValue(null);
      const res = await get(ADMIN).expect(404);
      expect(res.body.message).toBe('Not found');
      expect(findMany).not.toHaveBeenCalled();
    });

    it('refuses a missing learner, a page above 100 and an offset', async () => {
      await get(ADMIN, {
        organization_id: SCHOOL,
        unit_version_id: UNIT,
      }).expect(400);
      await get(ADMIN, { ...QUERY, limit: 101 }).expect(400);
      await get(ADMIN, { ...QUERY, page: 2 }).expect(400);
      expect(findMany).not.toHaveBeenCalled();
    });
  });
});
