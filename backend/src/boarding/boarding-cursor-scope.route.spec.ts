// API-PAGE-AC-002 through GET /boarding/dormitories: real controller, service
// and list helper; the Prisma double is wrapped as PrismaService wraps itself.
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { applyCallerCursorScope } from '../common/keyset-cursor-scope.helper';
import {
  cursorNaming,
  fakeTable,
} from '../common/testing/scoped-cursor-fake.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { BoardingRoomsService } from './boarding-rooms.service';
import { BoardingController } from './boarding.controller';
import { BoardingService } from './boarding.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SIBLING = '33333333-3333-4333-8333-333333333333';
const NOBODY = '99999999-9999-4999-8999-999999999999';

const dorm = (id: string, name: string, tenant: string, school: string) => ({
  id,
  name,
  tenant_id: tenant,
  organization_id: school,
});

const OWN_1 = 'aaaaaaaa-0000-4000-8000-000000000001';
const OWN_2 = 'aaaaaaaa-0000-4000-8000-000000000002';
const OWN_3 = 'aaaaaaaa-0000-4000-8000-000000000003';
const OTHER_TENANT = 'bbbbbbbb-0000-4000-8000-000000000001';
const OTHER_SCHOOL = 'cccccccc-0000-4000-8000-000000000001';

describe('API-PAGE-AC-002 GET /boarding/dormitories', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const prisma = applyCallerCursorScope({
      dormitories: fakeTable([
        dorm(OWN_1, 'Acacia', TENANT, SCHOOL),
        dorm(OWN_2, 'Cedar', TENANT, SCHOOL),
        dorm(OWN_3, 'Date', TENANT, SCHOOL),
        dorm(OTHER_TENANT, 'Baobab', 'tenant-b', 'school-b'),
        dorm(OTHER_SCHOOL, 'Baobab', TENANT, SIBLING),
      ]),
    });
    const module = await Test.createTestingModule({
      controllers: [BoardingController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        {
          provide: BoardingService,
          useFactory: () =>
            new BoardingService(
              new BoardingRoomsService(prisma as never),
              {} as never,
              {} as never,
              {} as never,
            ),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = { tenant_id: TENANT, sub: 'user-1' };
          req.organizationScope = {
            tenantWide: false,
            organizationIds: [SCHOOL],
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const list = async (cursorId: string) => {
    const response = await request(app.getHttpServer())
      .get('/boarding/dormitories')
      .query({ limit: 1, after: cursorNaming(cursorId) });
    return { status: response.status, body: response.body };
  };

  /** What a refusal says, without the per-request ids and clock. */
  const refusal = ({ status, body }: Awaited<ReturnType<typeof list>>) => ({
    status,
    error: { ...body.error, correlation_id: null, request_id: null },
    meta: { ...body.meta, timestamp: null },
  });

  it.each([
    ['another tenant', OTHER_TENANT],
    ['a sibling school', OTHER_SCHOOL],
  ])('answers a row id of %s as an id that names no row', async (_n, id) => {
    const foreign = await list(id);
    expect(refusal(foreign)).toEqual(refusal(await list(NOBODY)));
    expect(foreign.status).toBe(400);
    expect(foreign.body.error.message).toBe('Invalid pagination cursor');
  });

  it('still positions a page at a row id inside the caller school', async () => {
    const own = await list(OWN_2);
    expect(own.status).toBe(200);
    expect(own.body.data.map((d: { id: string }) => d.id)).toEqual([OWN_3]);
  });
});
