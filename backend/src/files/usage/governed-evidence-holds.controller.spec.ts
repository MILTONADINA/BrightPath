import { INestApplication, Type } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { randomUUID } from 'crypto';
import request from 'supertest';
import {
  RESPONSE_DTO_KEY,
  projectResponse,
} from '../../common/validation/response-projection';
import { PrismaService } from '../../prisma/prisma.service';
import { MemoryTable } from '../../release-control/governed/testing/governed-memory.spec-helper';
import {
  governedApp,
  servedInRelease,
} from '../../release-control/governed/testing/governed-http.spec-helper';
import { EvidenceHoldsController } from './governed-evidence-holds.controller';
import { EvidenceHoldsService } from './governed-evidence-holds.service';

const TENANT = randomUUID();
const PERSON = randomUUID();
const SCHOOL = randomUUID();
const FOREIGN_SCHOOL = randomUUID();
const organizations = new MemoryTable();
organizations.rows.push(
  { id: SCHOOL, tenant_id: TENANT },
  { id: FOREIGN_SCHOOL, tenant_id: randomUUID() },
);
const service = {
  list: jest.fn().mockResolvedValue({ items: [], nextCursor: null }),
  draft: jest.fn().mockResolvedValue({ id: 'd' }),
  publish: jest.fn().mockResolvedValue({ id: 'd' }),
};
const root = (school: string) => `/schools/${school}/evidence-holds`;
const body = {
  action: 'PLACE',
  targetType: 'file_object',
  targetId: randomUUID(),
  holdRef: 'case-1',
  purpose: 'inquiry',
  legalHold: false,
};

describe('J163 routes (GR-AC4, GR-AC5)', () => {
  let app: INestApplication;
  let reach = { tenantWide: true, organizationIds: [] as string[] };
  const http = () => request(app.getHttpServer());
  const draft = (payload: object, school = SCHOOL) =>
    http()
      .post(`${root(school)}/drafts`)
      .set('Idempotency-Key', randomUUID())
      .send(payload);

  beforeAll(async () => {
    app = await governedApp(
      EvidenceHoldsController,
      [
        { provide: EvidenceHoldsService, useValue: service },
        { provide: PrismaService, useValue: { organizations } },
      ],
      () => ({
        user: { sub: PERSON, tenant_id: TENANT },
        organizationScope: reach,
      }),
    );
  });
  afterAll(() => app.close());
  beforeEach(() => {
    reach = { tenantWide: true, organizationIds: [] };
    jest.clearAllMocks();
  });

  it('passes the server-derived scope to draft, publish and list', async () => {
    const scope = { tenantId: TENANT, organizationId: SCHOOL };
    await draft(body).expect(201);
    expect(service.draft.mock.calls[0].slice(0, 2)).toEqual([scope, PERSON]);
    await http()
      .post(`${root(SCHOOL)}/drafts/${randomUUID()}/publication`)
      .set('Idempotency-Key', randomUUID())
      .expect(201);
    await http().get(root(SCHOOL)).expect(200);
    expect(service.list.mock.calls[0][0]).toEqual(scope);
  });

  it('GR-13 the publication route projects the unverified-bytes flag to the caller', () => {
    const declared = new Reflector().get<Type<unknown>>(
      RESPONSE_DTO_KEY,
      Object.getOwnPropertyDescriptor(
        EvidenceHoldsController.prototype,
        'publish',
      )?.value,
    );
    expect(
      projectResponse(declared, { id: 'd', bytesUnverified: true }),
    ).toEqual({ id: 'd', bytesUnverified: true });
  });

  it('answers 404 for another tenant school and for a school out of reach', async () => {
    await draft(body, FOREIGN_SCHOOL).expect(404);
    reach = { tenantWide: false, organizationIds: [] };
    await draft(body).expect(404);
    await http().get(root(SCHOOL)).expect(404);
    reach = { tenantWide: false, organizationIds: [SCHOOL] };
    await draft(body).expect(201);
    expect(service.draft).toHaveBeenCalledTimes(1);
    expect(service.list).not.toHaveBeenCalled();
  });

  it('refuses malformed input and an oversize page', async () => {
    await draft({ ...body, targetType: 'conversation' }).expect(400);
    await draft({ ...body, purpose: '  ' }).expect(400);
    await draft({ ...body, tenantId: TENANT }).expect(400);
    // The school is the path segment; a body or query may not name one.
    await draft({ ...body, organizationId: SCHOOL }).expect(400);
    await http()
      .get(`${root(SCHOOL)}?organizationId=${SCHOOL}`)
      .expect(400);
    await http().get(root('not-a-uuid')).expect(400);
    await http()
      .get(`${root(SCHOOL)}?limit=101`)
      .expect(400);
    expect(service.draft).not.toHaveBeenCalled();
  });

  it('serves no route in a release runtime', async () => {
    expect(await servedInRelease(EvidenceHoldsController)).toEqual([]);
  });
});
