import request from 'supertest';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { StudentsListReadGuard } from './students-list-read.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';

const TENANT = '11111111-2222-4333-8444-555555555555';
const STUDENT = '11111111-2222-4333-8444-555555555556';

describe('SEC-049 student id is validated before school-scope database reads', () => {
  let app: INestApplication;
  const find = jest
    .fn()
    .mockResolvedValue({ id: STUDENT, organization_id: TENANT });
  const detail = jest.fn().mockResolvedValue({ id: STUDENT });
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [StudentsController],
      providers: [
        { provide: StudentsService, useValue: { findOne: detail } },
        { provide: PrismaService, useValue: { students: { findFirst: find } } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(StudentsListReadGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.use(
      (
        req: {
          user?: object;
          authorizedRoles?: string[];
          authorizedRoleRows?: object[];
          organizationScope?: object;
        },
        _res: unknown,
        next: () => void,
      ) => {
        req.user = { sub: TENANT, tenant_id: TENANT };
        req.authorizedRoles = ['admin'];
        req.authorizedRoleRows = [{ role: 'admin', organization_id: TENANT }];
        req.organizationScope = {
          tenantWide: false,
          organizationIds: [TENANT],
        };
        next();
      },
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(async () => app.close());
  beforeEach(() => jest.clearAllMocks());
  for (const id of ['%00', 'not-a-uuid', '..%5c..%5chealth']) {
    it(`refuses ${id} without a scope or business-data query`, async () => {
      await request(app.getHttpServer()).get(`/students/${id}`).expect(400);
      expect(find).not.toHaveBeenCalled();
      expect(detail).not.toHaveBeenCalled();
    });
  }
  it('keeps the scoped read for a legitimate UUID', async () => {
    const res = await request(app.getHttpServer())
      .get(`/students/${STUDENT}`)
      .expect(200);
    expect(res.body.id).toBe(STUDENT);
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: STUDENT,
          tenant_id: TENANT,
          organization_id: { in: [TENANT] },
        }),
      }),
    );
    expect(detail).toHaveBeenCalledTimes(1);
  });
});
