// API-PAGE-AC-002 through GET /it-support/devices: real controller, service and
// reader; the Prisma double is wrapped as PrismaService wraps itself. The
// release marker and sign-in guard are stubbed; the leaf grant is real input.
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../../audit/audit.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  ICT_CAPABILITY,
  ICT_GRANT_SOURCE,
} from '../../common/capabilities/ict-support.capabilities';
import { applyCallerCursorScope } from '../../common/keyset-cursor-scope.helper';
import {
  cursorNaming,
  fakeTable,
} from '../../common/testing/scoped-cursor-fake.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { grantSourceFor } from './ict-devices.fake-prisma';
import { IctDevicesReleaseGuard } from './ict-devices-release.guard';
import { IctDevicesController } from './ict-devices.controller';
import { IctDevicesService } from './ict-devices.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SIBLING = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const NOBODY = '99999999-9999-4999-8999-999999999999';
const OWN_1 = 'aaaaaaaa-0000-4000-8000-000000000001';
const OWN_2 = 'aaaaaaaa-0000-4000-8000-000000000002';
const OWN_3 = 'aaaaaaaa-0000-4000-8000-000000000003';
const OTHER_TENANT = 'bbbbbbbb-0000-4000-8000-000000000001';
const OTHER_SCHOOL = 'cccccccc-0000-4000-8000-000000000001';

const device = (id: string, tenant: string, leaf: string, day: number) => ({
  id,
  tenant_id: tenant,
  organization_id: leaf,
  asset_tag: `TAG-${day}`,
  type: 'laptop',
  status: 'active',
  location: null,
  current_custodian_id: null,
  version: 1,
  created_at: new Date(Date.UTC(2026, 0, day)),
  updated_at: new Date(Date.UTC(2026, 0, day)),
});

describe('API-PAGE-AC-002 GET /it-support/devices', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const prisma = applyCallerCursorScope({
      ict_devices: fakeTable([
        device(OWN_1, TENANT, SCHOOL, 9),
        device(OWN_2, TENANT, SCHOOL, 3),
        device(OWN_3, TENANT, SCHOOL, 1),
        device(OTHER_TENANT, 'tenant-b', 'school-b', 6),
        device(OTHER_SCHOOL, TENANT, SIBLING, 6),
      ]),
    });
    const module = await Test.createTestingModule({
      controllers: [IctDevicesController],
      providers: [
        IctDevicesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: {} },
        {
          provide: ICT_GRANT_SOURCE,
          useValue: grantSourceFor(ACTOR, [
            {
              capability: ICT_CAPABILITY.INVENTORY_READ,
              organization_id: SCHOOL,
            },
          ]),
        },
      ],
    })
      .overrideGuard(IctDevicesReleaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = {
            tenant_id: TENANT,
            sub: ACTOR,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const list = async (cursorId: string) => {
    const response = await request(app.getHttpServer())
      .get('/it-support/devices')
      .query({ after: cursorNaming(cursorId) });
    return { status: response.status, body: response.body };
  };

  it.each([
    ['another tenant', OTHER_TENANT],
    ['a sibling school', OTHER_SCHOOL],
  ])('answers a row id of %s as an id that names no row', async (_n, id) => {
    const foreign = await list(id);
    expect(foreign).toEqual(await list(NOBODY));
    expect(foreign.status).toBe(400);
    expect(foreign.body.message).toBe('Invalid pagination cursor');
  });

  it('still positions a page at a row id inside the caller leaf', async () => {
    const own = await list(OWN_2);
    expect(own.status).toBe(200);
    expect(own.body.data.map((d: { id: string }) => d.id)).toEqual([OWN_3]);
  });
});
