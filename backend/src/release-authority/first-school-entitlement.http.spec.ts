import request = require('supertest');
import { Logger } from '@nestjs/common';
import {
  TENANT_A,
  TENANT_B,
} from '../tenancy-lifecycle/testing/offer-db.fixture';
import {
  firstSchoolEntitlementHttpFixture,
  ACTIVATION_OPERATIONS,
} from './testing/first-school-entitlement-http.spec-helper';

const path = `/api/v1/platform/tenants/${TENANT_A}`;
describe('INV-AUTHZ-175 manifest-gated first-school operator activation', () => {
  const env = { ...process.env };
  let f: Awaited<ReturnType<typeof firstSchoolEntitlementHttpFixture>>;
  beforeAll(() => {
    process.env.NODE_ENV = 'production';
  });
  beforeEach(async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    f = await firstSchoolEntitlementHttpFixture();
  });
  afterEach(async () => {
    await f?.app.close();
    jest.restoreAllMocks();
  });
  afterAll(() => {
    process.env = env;
  });

  async function admittedRead() {
    const response = await request(f.app.getHttpServer())
      .get(`${path}/activation-offers`)
      .set(f.session.headers)
      .expect(200);
    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0].id).toBe(f.body.offer_id);
  }
  function noEffects() {
    expect(f.db.terms).toEqual([]);
    expect(f.db.subscriptions).toEqual([]);
    expect(f.db.audits).toEqual([]);
    expect(
      f.db.tenants.every((row) => row.subscription_status === 'pending'),
    ).toBe(true);
  }

  it('INV-AUTHZ-175 published operations admit the live platform administrator and activate only the path tenant', async () => {
    await admittedRead();
    const response = await request(f.app.getHttpServer())
      .post(`${path}/subscriptions`)
      .set(f.session.headers)
      .send(f.body)
      .expect(201);
    expect(response.body.state).toBe('active');
    expect(f.db.terms).toHaveLength(1);
    expect(f.db.subscriptions).toHaveLength(1);
    expect(f.db.audits).toHaveLength(1);
    expect(f.db.tenants[0].subscription_status).toBe('active');
    expect(f.db.tenants[1].subscription_status).toBe('pending');
  });

  it.each([
    'unpublished',
    'school principal',
    'other tenant',
    'missing grant',
    'missing reauth',
    'v2 profile',
    'v3 profile',
  ])(
    'INV-AUTHZ-175 refuses %s without a 500 or any activation write',
    async (kind) => {
      // Positive control makes every refusal case fail on the missing installed adapter.
      await admittedRead();
      let target = path;
      if (kind === 'unpublished') f.authority.setEnabled([]);
      if (kind === 'school principal') {
        Object.assign(f.session.snapshot, {
          tenantId: TENANT_A,
          leafSchoolId: 'school-1',
        });
        Object.assign(f.session.access_grants.rows[0], {
          scope_kind: 'SCHOOL',
          tenant_id: TENANT_A,
          organization_id: 'school-1',
        });
      }
      if (kind === 'other tenant')
        target = `/api/v1/platform/tenants/${TENANT_B}`;
      if (kind === 'missing grant')
        f.session.access_grants.rows[0].status = 'REVOKED';
      if (kind === 'missing reauth') f.setElevated(false);
      if (kind === 'v2 profile' || kind === 'v3 profile') {
        f.setVersion(kind === 'v2 profile' ? 2 : 3);
        // The older published profile has no operator-activation operations.
        f.authority.setEnabled([]);
      }
      const response = await request(f.app.getHttpServer())
        .post(`${target}/subscriptions`)
        .set(f.session.headers)
        .send(f.body);
      expect([403, 409, 503]).toContain(response.status);
      expect(response.status).not.toBe(500);
      console.info(
        `FIRST-SCHOOL refusal=${kind} status=${response.status} code=${response.body.code}`,
      );
      if (kind === 'other tenant') expect(response.status).toBe(409);
      if (
        ['school principal', 'missing grant', 'missing reauth'].includes(kind)
      )
        expect(response.status).toBe(403);
      if (kind === 'unpublished' || kind.endsWith('profile')) {
        expect(response.status).toBe(503);
        expect(response.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      }
      noEffects();
      if (
        kind === 'unpublished' ||
        kind === 'school principal' ||
        kind === 'missing grant' ||
        kind === 'missing reauth' ||
        kind.endsWith('profile')
      ) {
        const read = await request(f.app.getHttpServer())
          .get(`${target}/activation-offers`)
          .set(f.session.headers);
        expect([403, 503]).toContain(read.status);
      }
    },
  );

  it('INV-AUTHZ-175 trial remains uncatalogued even with both activation operations published', async () => {
    await admittedRead();
    expect(ACTIVATION_OPERATIONS).toHaveLength(2);
    await request(f.app.getHttpServer())
      .post(`${path}/trials`)
      .set(f.session.headers)
      .send(f.body)
      .expect(503);
    noEffects();
  });
});
