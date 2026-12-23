import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PrismaService } from '../../prisma/prisma.service';
import * as governance from './report-card-delivery-governance.helper';
import { ReportCardDeliveryDraftController } from './report-card-delivery-draft.controller';
import { ReportCardDeliveryObservationController } from './report-card-delivery-observation.controller';
import { ReportCardDeliveryPolicyController } from './report-card-delivery-policy.controller';
import { ReportCardDeliveryLifecycleService } from './report-card-delivery-lifecycle.service';
import { ReportCardDeliveryReadService } from './report-card-delivery-read.service';
import {
  A,
  D,
  G,
  I,
  O,
  O2,
  S,
  T,
  T2,
  deliveryStore,
  issueRow,
  linkRow,
  policyRow,
  schoolRow,
} from './report-card-delivery-store.spec-helper';

const BASE = '/report-cards/deliveries';
const DRAFT = '60000000-0000-4000-8000-000000000001';
const FUTURE = '2099-01-01T00:00:00.000Z';
const words = {
  reason: 'Channel review',
  evidence: 'Minute 4',
  provenance: 'Delivery desk',
};
const draftBody = {
  intent_id: I,
  channels: ['email'],
  recipient_relationships: ['guardian'],
  effective_from: FUTURE,
  ...words,
};
const publishBody = {
  intent_id: DRAFT,
  draft_id: DRAFT,
  base_version: 0,
  ...words,
};
const observationBody = {
  intent_id: D,
  issue_id: I,
  recipient_guardian_id: G,
  channel: 'email',
  state: 'PENDING',
  ...words,
};

describe('FR-045 and FR-046 delivery routes', () => {
  let app: INestApplication;
  let store: ReturnType<typeof deliveryStore>;
  let session = { sub: A, tenant_id: T };
  let roleScope = { tenantWide: false, organizationIds: [O] };
  const named = { isNamedApprover: jest.fn(() => Promise.resolve(true)) };

  async function start(seed: Parameters<typeof deliveryStore>[0] = {}) {
    store = deliveryStore(seed);
    // Nest runs the lifecycle hook of the provided client; no database exists.
    jest.spyOn(store.db, 'onModuleInit').mockResolvedValue();
    const guard: CanActivate = {
      canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest();
        req.user = session;
        req.organizationScope = roleScope;
        return true;
      },
    };
    const module = await Test.createTestingModule({
      controllers: [
        ReportCardDeliveryDraftController,
        ReportCardDeliveryPolicyController,
        ReportCardDeliveryObservationController,
      ],
      providers: [
        ReportCardDeliveryLifecycleService,
        ReportCardDeliveryReadService,
        { provide: PrismaService, useValue: store.db },
        { provide: governance.REPORT_CARD_DELIVERY_APPROVERS, useValue: named },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(guard)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    return request(app.getHttpServer());
  }

  beforeEach(() => {
    jest.restoreAllMocks();
    named.isNamedApprover.mockClear();
    session = { sub: A, tenant_id: T };
    roleScope = { tenantWide: false, organizationIds: [O] };
  });
  afterEach(() => app.close());

  function admitted() {
    jest
      .spyOn(governance, 'isReportCardDeliveryLifecycleAdmitted')
      .mockReturnValue(true);
  }

  it.each([
    ['post', `${BASE}/policy-drafts`, draftBody],
    ['post', `${BASE}/policy-versions`, publishBody],
    ['get', `${BASE}/policy-drafts`, undefined],
    ['get', `${BASE}/policy-versions`, undefined],
    ['post', `${BASE}/observations`, observationBody],
    ['get', `${BASE}/observations?issue_id=${I}`, undefined],
  ] as const)('%s %s refuses while uncatalogued', async (verb, path, body) => {
    // Nothing is stored, so a route that read before refusing answers otherwise.
    const http = await start({ issues: [], schools: [] });
    const response = await (
      verb === 'post' ? http.post(path).send(body) : http.get(path)
    ).expect(404);
    expect(JSON.stringify(response.body)).toContain(
      'RELEASE.OPERATION.DISABLED',
    );
    expect(store.transaction).not.toHaveBeenCalled();
  });

  it('saves a draft for the signed-in preparer and publishes exactly it by another person', async () => {
    admitted();
    const http = await start({ policies: [] });
    session = { sub: S, tenant_id: T };
    const saved = await http
      .post(`${BASE}/policy-drafts`)
      .send(draftBody)
      .expect(201);
    expect(saved.body).toMatchObject({ school_id: O, prepared_by: S });
    expect(saved.body).not.toHaveProperty('intent_digest');
    await http
      .post(`${BASE}/policy-drafts`)
      .send(draftBody)
      .expect(201)
      .expect((again) => expect(again.body.id).toBe(saved.body.id));
    expect(store.drafts).toHaveLength(1);

    const body = { ...publishBody, draft_id: DRAFT };
    store.drafts[0].id = DRAFT;
    await http
      .post(`${BASE}/policy-versions`)
      .send(body)
      .expect(403)
      .expect((res) =>
        expect(res.body.code).toBe('REPORT_CARD.DELIVERY.SELF_APPROVAL'),
      );
    expect(store.policies).toHaveLength(0);

    session = { sub: A, tenant_id: T };
    const published = await http
      .post(`${BASE}/policy-versions`)
      .send(body)
      .expect(201);
    expect(published.body).toMatchObject({
      version_no: 1,
      channels: ['email'],
      prepared_by: S,
      published_by: A,
      effective_from: FUTURE,
    });
  });

  it('refuses a caller-supplied preparer, subject or provider state', async () => {
    admitted();
    const http = await start();
    await http
      .post(`${BASE}/policy-versions`)
      .send({ ...publishBody, subject_id: S })
      .expect(400);
    await http
      .post(`${BASE}/policy-drafts`)
      .send({ ...draftBody, prepared_by: S })
      .expect(400);
    await http
      .post(`${BASE}/observations`)
      .send({ ...observationBody, state: 'SENT' })
      .expect(400);
    expect(store.transaction).not.toHaveBeenCalled();
  });

  it('takes the evidence subject from the stored issuer', async () => {
    admitted();
    const http = await start();
    await http.post(`${BASE}/observations`).send(observationBody).expect(201);
    expect(store.audits[0]).toMatchObject({
      changes: { subject_id: S, observation: 'UNKNOWN' },
    });
    session = { sub: String(issueRow.issued_by), tenant_id: T };
    await http
      .post(`${BASE}/observations`)
      .send({ ...observationBody, intent_id: DRAFT })
      .expect(403);
    expect(store.deliveries).toHaveLength(1);
  });

  it.each([
    ['another school draft', { organization_id: O2 }],
    ['another tenant draft', { tenant_id: T2 }],
  ])('cannot publish %s', async (_label, foreign) => {
    admitted();
    const theirs = {
      tenant_id: T,
      organization_id: O,
      id: DRAFT,
      channels: ['email'],
      recipient_relationships: ['guardian'],
      effective_from: new Date(FUTURE),
      effective_to: null,
      prepared_by: S,
      ...foreign,
    };
    const http = await start({ policies: [], drafts: [theirs] });
    await http.post(`${BASE}/policy-versions`).send(publishBody).expect(404);
    expect(store.policies).toHaveLength(0);
  });

  it.each([
    ['post', `${BASE}/policy-drafts`, { ...draftBody, school_id: O }],
    ['post', `${BASE}/policy-versions`, { ...publishBody, school_id: O }],
    ['post', `${BASE}/observations`, { ...observationBody, school_id: O }],
    ['get', `${BASE}/policy-drafts?school_id=${O}`, undefined],
    ['get', `${BASE}/policy-versions?school_id=${O2}`, undefined],
    ['get', `${BASE}/observations?school_id=${O2}&issue_id=${I}`, undefined],
  ] as const)(
    '%s %s refuses a caller-named school in the validation pipe',
    async (verb, path, body) => {
      admitted();
      const http = await start();
      const response = await (
        verb === 'post' ? http.post(path).send(body) : http.get(path)
      ).expect(400);
      expect(JSON.stringify(response.body)).toContain('school_id');
      expect(store.transaction).not.toHaveBeenCalled();
    },
  );

  const OTHER_SCHOOL = '20000000-0000-4000-8000-000000000002';
  const bothSchools = [schoolRow, { ...schoolRow, id: OTHER_SCHOOL }];
  const theirScope = { organization_id: OTHER_SCHOOL };
  const theirDraft = {
    tenant_id: T,
    organization_id: OTHER_SCHOOL,
    id: DRAFT,
    channels: ['email'],
    recipient_relationships: ['guardian'],
    effective_from: new Date(FUTURE),
    effective_to: null,
    prepared_by: S,
  };
  const theirDelivery = {
    tenant_id: T,
    organization_id: OTHER_SCHOOL,
    id: 'theirs',
    issue_id: I,
    channel: 'email',
    state: 'PENDING',
    failure_code: null,
    recorded_at: new Date(FUTURE),
  };
  const theirSchool = () => ({
    schools: bothSchools,
    issues: [{ ...issueRow, ...theirScope }],
    drafts: [theirDraft],
    policies: [{ ...policyRow, ...theirScope, id: 'theirs' }],
    deliveries: [theirDelivery],
  });

  it('a caller of one school reads and writes nothing of another', async () => {
    admitted();
    const http = await start(theirSchool());
    await http.post(`${BASE}/policy-versions`).send(publishBody).expect(404);
    await http.post(`${BASE}/observations`).send(observationBody).expect(404);
    await http.get(`${BASE}/observations?issue_id=${I}`).expect(404);
    for (const list of ['policy-drafts', 'policy-versions']) {
      const page = await http.get(`${BASE}/${list}`).expect(200);
      expect(page.body).toMatchObject({ total: 0, items: [] });
    }
    expect(store.policies).toHaveLength(1);
    expect(store.deliveries).toHaveLength(1);
    expect(store.audits).toHaveLength(0);
  });

  it('files a publication and an observation under the school of the stored record', async () => {
    admitted();
    roleScope = { tenantWide: false, organizationIds: [O, O2] };
    const http = await start({ ...theirSchool(), policies: [] });
    const published = await http
      .post(`${BASE}/policy-versions`)
      .send(publishBody)
      .expect(201);
    expect(published.body).toMatchObject({ school_id: O2, version_no: 1 });
    store.policies[0].effective_from = new Date(0);
    await http
      .post(`${BASE}/observations`)
      .send({ ...observationBody, intent_id: DRAFT })
      .expect(201);
    expect(store.deliveries[1]).toMatchObject({ organization_id: O2 });
    expect(store.audits.map((row) => row.school_id)).toEqual([O2, O2]);
    const seen = await http
      .get(`${BASE}/observations?issue_id=${I}`)
      .expect(200);
    expect(seen.body).toMatchObject({ total: 2 });
  });

  it.each([
    [
      'two school rows',
      { tenantWide: false, organizationIds: [O, O2] },
      bothSchools,
      403,
    ],
    [
      'tenant-wide over two schools',
      { tenantWide: true, organizationIds: [] },
      bothSchools,
      403,
    ],
    [
      'no school row',
      { tenantWide: false, organizationIds: [] },
      [schoolRow],
      404,
    ],
    [
      'a group row only (ADR-006)',
      { tenantWide: false, organizationIds: [O] },
      [{ ...schoolRow, type: 'group' }],
      404,
    ],
    [
      'a school row of another tenant',
      { tenantWide: false, organizationIds: [O] },
      [{ ...schoolRow, tenant_id: T2 }],
      404,
    ],
  ])(
    'with %s no school is derived for a draft or a list',
    async (_label, held, schools, status) => {
      admitted();
      roleScope = held;
      const http = await start({ schools });
      await http.post(`${BASE}/policy-drafts`).send(draftBody).expect(status);
      await http.get(`${BASE}/policy-drafts`).expect(status);
      await http.get(`${BASE}/policy-versions`).expect(status);
      expect(store.drafts).toHaveLength(0);
      expect(store.transaction).not.toHaveBeenCalled();
    },
  );

  it('a tenant-wide caller of a one-school tenant works in that school', async () => {
    admitted();
    roleScope = { tenantWide: true, organizationIds: [] };
    session = { sub: S, tenant_id: T };
    const http = await start({
      schools: [
        schoolRow,
        { ...schoolRow, id: 'root', type: 'group' },
        { ...schoolRow, id: 'abroad', tenant_id: T2 },
      ],
    });
    const saved = await http
      .post(`${BASE}/policy-drafts`)
      .send(draftBody)
      .expect(201);
    expect(saved.body).toMatchObject({ school_id: O });
  });

  it('an issue of another tenant is not found, for a write and for the list', async () => {
    admitted();
    roleScope = { tenantWide: true, organizationIds: [] };
    const http = await start({
      issues: [{ ...issueRow, tenant_id: T2 }],
      links: [linkRow],
    });
    await http.post(`${BASE}/observations`).send(observationBody).expect(404);
    await http.get(`${BASE}/observations?issue_id=${I}`).expect(404);
    expect(store.deliveries).toHaveLength(0);
  });

  it("lists this school's drafts with their content for the approver", async () => {
    admitted();
    const http = await start();
    session = { sub: S, tenant_id: T };
    await http.post(`${BASE}/policy-drafts`).send(draftBody).expect(201);
    store.drafts.push({ ...store.drafts[0], id: 'theirs', tenant_id: T2 });
    session = { sub: A, tenant_id: T };
    const page = await http.get(`${BASE}/policy-drafts`).expect(200);
    expect(page.body).toMatchObject({
      total: 1,
      page: 1,
      page_size: 20,
      items: [{ channels: ['email'], prepared_by: S }],
    });
    // A caller of the other school sees none of it.
    roleScope = { tenantWide: false, organizationIds: [O2] };
    store.schools.push({ ...schoolRow, id: O2 });
    const theirs = await http.get(`${BASE}/policy-drafts`).expect(200);
    expect(theirs.body).toMatchObject({ total: 0, items: [] });
  });

  it("another preparer cannot take over a draft's intent", async () => {
    admitted();
    const http = await start({ policies: [] });
    session = { sub: S, tenant_id: T };
    await http.post(`${BASE}/policy-drafts`).send(draftBody).expect(201);
    session = { sub: A, tenant_id: T };
    await http
      .post(`${BASE}/policy-drafts`)
      .send(draftBody)
      .expect(409)
      .expect((res) =>
        expect(res.body.code).toBe('REPORT_CARD.DELIVERY.INTENT_CONFLICT'),
      );
    expect(store.drafts).toHaveLength(1);
  });

  it('an unknown issue is not found, for a write and for the list', async () => {
    admitted();
    const http = await start({ issues: [] });
    await http.post(`${BASE}/observations`).send(observationBody).expect(404);
    await http.get(`${BASE}/observations?issue_id=${I}`).expect(404);
    expect(store.deliveries).toHaveLength(0);
  });

  it('lists only this school, newest version first, at most 100 a page', async () => {
    admitted();
    const rows = [1, 2, 3].map((version_no) => ({
      ...policyRow,
      id: `v${version_no}`,
      version_no,
    }));
    const http = await start({
      policies: [
        ...rows,
        { ...policyRow, id: 'theirs', organization_id: O2, version_no: 9 },
      ],
      deliveries: [
        {
          tenant_id: T,
          organization_id: O,
          id: D,
          issue_id: I,
          channel: 'email',
          state: 'PENDING',
          failure_code: null,
          recorded_at: new Date(FUTURE),
        },
        { tenant_id: T2, organization_id: O, id: 'x', issue_id: I },
      ],
    });
    const page = await http
      .get(`${BASE}/policy-versions?page=2&page_size=2`)
      .expect(200);
    expect(page.body).toMatchObject({ total: 3, page: 2, page_size: 2 });
    expect(page.body.items.map((i: { id: string }) => i.id)).toEqual(['v1']);
    expect(page.body.items[0]).not.toHaveProperty('intent_digest');
    const seen = await http
      .get(`${BASE}/observations?issue_id=${I}`)
      .expect(200);
    expect(seen.body).toMatchObject({ total: 1, page: 1, page_size: 20 });
    await http.get(`${BASE}/policy-versions?page_size=101`).expect(400);
  });
});
