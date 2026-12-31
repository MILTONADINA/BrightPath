/** feature 74 FR-011..FR-014 through the real routes. */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  APP_BOOT_PLACEHOLDERS,
  withPlaceholders,
} from '../wiring/wave-l.globals.spec-helper';
import {
  LABELLED,
  LEARNER,
  OPERATOR,
  OTHER,
  PERSON,
  SCHOOL,
  SECOND_OPERATOR,
  SIBLING,
  TENANT,
  bootCatalogue,
} from './provider-data-exchange-catalogue.spec-helper';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));
// The ceremony store only: the guard and the route's purpose map are real. A
// live elevation exists unless the request says the session never stepped up.
const purposesAsked: (string | null)[] = [];
jest.mock('../auth/web-credentials/purpose-elevation.helper', () => ({
  requirePurposeElevation: async (
    _runtime: unknown,
    req: { headers: Record<string, string> },
    purpose: string | null,
  ) => {
    purposesAsked.push(purpose);
    if (req.headers['x-no-step-up'] || purpose === null)
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      throw new (require('@nestjs/common').ForbiddenException)(
        'AUTH.ELEVATION.REQUIRED',
      );
  },
}));

type Booted = Awaited<ReturnType<typeof bootCatalogue>>;
const window = {
  effective_from: '2000-01-01T00:00:00.000Z',
  effective_to: '2100-01-01T00:00:00.000Z',
};
const provenance = { provenance_ref: 'registry-letter', reason: 'Onboarding' };
const connection = {
  source_ref: 'conn-1',
  source_version: 1,
  publication_version: 1,
  ...window,
  ...provenance,
  connection: 'test-exchange',
  kind: 'government_exam',
  legal_owner: 'Examinations council',
  certification_ref: 'cert-1',
  schema_authority_ref: 'authority-1',
  correction_contract_ref: 'corrections-1',
  disclosure_contract_ref: 'disclosure-1',
  evidence: { effective_date: 'gazette-1' },
};
const schema = (connectionPublicationId: string) => ({
  source_ref: 'schema-1',
  source_version: 1,
  publication_version: 1,
  ...window,
  ...provenance,
  connection: 'test-exchange',
  connection_publication_id: connectionPublicationId,
  version: 'v1',
  schema_effective_from: '2026-01-01',
  legal_owner: 'Examinations council',
  certification_status: 'sandbox',
});
const mapping = {
  source_ref: 'map-1',
  source_version: 1,
  publication_version: 1,
  ...window,
  ...provenance,
  connection: 'test-exchange',
  internal_id: LEARNER,
  external_id: 'IDX-1',
  mapping_effective_from: '2026-01-01',
  verified_evidence_ref: 'verified-1',
};
const platform = '/exchange/catalogue';
const school = `/exchange/catalogue/schools/${SCHOOL}/mappings`;
const review = { decision: 'reviewed', review_ref: 'r-1', reason: 'Checked' };
const revoke = { decision: 'revoked', review_ref: 'r-2', reason: 'Withdrawn' };
const of = (family: string, source_ref: string) => ({
  family,
  source_ref,
  source_version: 1,
});

describe('feature 74 exchange catalogue lifecycles', () => {
  let restore: () => void;
  let t: Booted;
  let app: INestApplication;
  beforeAll(() => {
    restore = withPlaceholders(APP_BOOT_PLACEHOLDERS);
  });
  afterAll(() => restore());
  beforeEach(async () => {
    t = await bootCatalogue();
    app = t.app;
  });
  afterEach(async () => {
    await app.close();
  });

  const post = (sub: string, path: string, body: object, tenant?: string) => {
    const call = request(app.getHttpServer()).post(path).set('x-sub', sub);
    return (tenant ? call.set('x-tenant', tenant) : call).send(body);
  };
  const read = (sub: string, path: string, tenant?: string) => {
    const call = request(app.getHttpServer()).get(path).set('x-sub', sub);
    return tenant ? call.set('x-tenant', tenant) : call;
  };
  const ok = async (call: request.Test) => {
    const res = await call;
    expect(res.status === 201 ? 201 : res.body).toBe(201);
    return (res.body as { data: Record<string, string> }).data;
  };

  async function publishedConnection() {
    await ok(post(OPERATOR, `${platform}/connections`, connection));
    const key = of('exchange_connections', 'conn-1');
    await ok(
      post(SECOND_OPERATOR, `${platform}/sources/decisions`, {
        ...key,
        ...review,
      }),
    );
    return ok(post(OPERATOR, `${platform}/sources/publications`, key));
  }

  it('AC-011-1 two grant holders publish a connection with its evidence', async () => {
    await publishedConnection();
    expect(t.connections).toEqual([
      {
        connection: 'test-exchange',
        evidence: expect.objectContaining({
          certification_ref: 'cert-1',
          effective_date: 'gazette-1',
        }),
      },
    ]);
  });

  it.each([
    ['a role label with no grant', LABELLED, undefined],
    ['a tenant-bound principal', OPERATOR, TENANT],
    ['a school approver', PERSON, TENANT],
  ])('AC-011-2 refuses %s', async (_name, sub, tenant) => {
    const res = await post(sub, `${platform}/connections`, connection, tenant);
    expect(res.status).toBe(403);
    expect(t.sources).toHaveLength(0);
  });

  it.each([
    ['connections', connection],
    ['schema-versions', schema(LEARNER)],
    ['sources/decisions', { ...of('exchange_connections', 'x'), ...review }],
    ['sources/publications', of('exchange_connections', 'x')],
    [
      'schema-versions/activations',
      { source_ref: 'schema-1', source_version: 1 },
    ],
  ])(
    'AC-011-2 a grant holder without a fresh step-up writes nothing: %s',
    async (path, body) => {
      purposesAsked.length = 0;
      const res = await post(OPERATOR, `${platform}/${path}`, body).set(
        'x-no-step-up',
        '1',
      );
      expect(res.status).toBe(403);
      expect(purposesAsked).toEqual(['PLATFORM_TENANT_LIFECYCLE']);
      expect(t.sources).toHaveLength(0);
    },
  );

  it('AC-011-2 refuses a support session of a grant holder', async () => {
    const res = await post(OPERATOR, `${platform}/connections`, connection).set(
      'x-support-session',
      'support-1',
    );
    expect(res.status).toBe(403);
    expect(t.sources).toHaveLength(0);
  });

  it('AC-011-2 refuses the author as reviewer', async () => {
    await ok(post(OPERATOR, `${platform}/connections`, connection));
    const res = await post(OPERATOR, `${platform}/sources/decisions`, {
      ...of('exchange_connections', 'conn-1'),
      ...review,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CATALOGUE_SEPARATION_REQUIRED');
  });

  it('AC-011-3 revoking the source leaves the connection a candidate', async () => {
    await publishedConnection();
    await ok(
      post(SECOND_OPERATOR, `${platform}/sources/decisions`, {
        ...of('exchange_connections', 'conn-1'),
        ...revoke,
      }),
    );
    expect(t.connections[0].evidence).toEqual({});
  });

  async function publishedSchema() {
    const receipt = await publishedConnection();
    await ok(post(OPERATOR, `${platform}/schema-versions`, schema(receipt.id)));
    const key = of('exchange_schema_versions', 'schema-1');
    await ok(
      post(SECOND_OPERATOR, `${platform}/sources/decisions`, {
        ...key,
        ...review,
      }),
    );
    await ok(post(OPERATOR, `${platform}/sources/publications`, key));
    return { source_ref: 'schema-1', source_version: 1 };
  }
  const activate = `${platform}/schema-versions/activations`;

  it('AC-012-1 publishes a draft that its reviewer activates', async () => {
    const key = await publishedSchema();
    expect(t.schemas[0].status).toBe('draft');
    await ok(post(SECOND_OPERATOR, activate, key));
    expect(t.schemas[0].status).toBe('active');
    await ok(post(SECOND_OPERATOR, activate, key));
  });

  it('AC-012-2 refuses the author, then withdraws and never reactivates', async () => {
    const key = await publishedSchema();
    expect((await post(OPERATOR, activate, key)).status).toBe(409);
    expect(t.schemas[0].status).toBe('draft');
    await ok(
      post(SECOND_OPERATOR, `${platform}/sources/decisions`, {
        family: 'exchange_schema_versions',
        ...key,
        ...revoke,
      }),
    );
    expect(t.schemas[0].status).toBe('withdrawn');
    expect((await post(SECOND_OPERATOR, activate, key)).status).toBe(409);
    expect(t.schemas[0].status).toBe('withdrawn');
  });

  async function publishedMapping() {
    await publishedConnection();
    await ok(post(PERSON, `${school}/sources`, mapping, TENANT));
    const key = { source_ref: 'map-1', source_version: 1 };
    await ok(post(OTHER, `${school}/decisions`, { ...key, ...review }, TENANT));
    await ok(post(PERSON, `${school}/publications`, key, TENANT));
    return key;
  }

  it('AC-013-1 two named approvers write a mapping in the session tenant and path school (role-label case)', async () => {
    await publishedMapping();
    expect(t.mappings).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        internal_id: LEARNER,
      }),
    ]);
  });

  it.each([
    ['a platform operator', OPERATOR, undefined, school],
    [
      'an approver of another school',
      PERSON,
      TENANT,
      `/exchange/catalogue/schools/${SIBLING}/mappings`,
    ],
  ])('AC-013-2 refuses %s', async (_name, sub, tenant, base) => {
    const res = await post(sub, `${base}/sources`, mapping, tenant);
    expect(res.status).toBe(403);
    expect(t.sources).toHaveLength(0);
  });

  it('AC-013-3 ends a mapping only with its last day, and never extends it (role-label case)', async () => {
    const key = await publishedMapping();
    const without = await post(
      OTHER,
      `${school}/decisions`,
      { ...key, ...revoke },
      TENANT,
    );
    expect(without.body.error.code).toBe('CATALOGUE_END_DAY_REQUIRED');
    expect(t.decisions.filter((d) => d.decision === 'revoked')).toHaveLength(0);
    const early = await post(
      OTHER,
      `${school}/decisions`,
      { ...key, ...revoke, effective_to: '2025-01-01' },
      TENANT,
    );
    expect(early.body.error.code).toBe('CATALOGUE_END_DAY_INVALID');
    await ok(
      post(
        OTHER,
        `${school}/decisions`,
        { ...key, ...revoke, effective_to: '2026-03-31' },
        TENANT,
      ),
    );
    expect(t.mappings[0].effective_to).toEqual(new Date('2026-03-31'));
  });

  it('AC-013-3 a replayed revocation returns the decision and moves no end day (role-label case)', async () => {
    const key = await publishedMapping();
    const end = (effective_to: string) =>
      ok(
        post(
          OTHER,
          `${school}/decisions`,
          { ...key, ...revoke, effective_to },
          TENANT,
        ),
      );
    const first = await end('2026-03-31');
    expect(await end('2026-02-28')).toEqual(first);
    expect(t.mappings[0].effective_to).toEqual(new Date('2026-03-31'));
    expect(t.decisions.filter((d) => d.decision === 'revoked')).toHaveLength(1);
  });

  it('AC-014-1 reads a source with its decision and publication, one school only (role-label case)', async () => {
    await publishedMapping();
    const found = await read(OTHER, `${school}/sources/map-1/1`, TENANT);
    expect(found.status).toBe(200);
    expect(found.body.data).toEqual(
      expect.objectContaining({
        state: 'reviewed',
        publication_id: expect.any(String),
      }),
    );
    expect(found.body.data.source.projection).toEqual(
      expect.objectContaining({ externalId: 'IDX-1', internalId: LEARNER }),
    );
    const sibling = await read(
      OTHER,
      `/exchange/catalogue/schools/${SIBLING}/mappings/sources/map-1/1`,
      TENANT,
    );
    expect(sibling.status).toBe(403);
    const platformRead = await read(
      SECOND_OPERATOR,
      `${platform}/sources/exchange_connections/conn-1/1`,
    );
    expect(platformRead.status).toBe(200);
  });
});
