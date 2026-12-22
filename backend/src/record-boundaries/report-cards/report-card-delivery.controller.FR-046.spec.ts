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
  policyRow,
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
  school_id: O,
  intent_id: I,
  channels: ['email'],
  recipient_relationships: ['guardian'],
  effective_from: FUTURE,
  ...words,
};
const publishBody = {
  school_id: O,
  intent_id: DRAFT,
  draft_id: DRAFT,
  base_version: 0,
  ...words,
};
const observationBody = {
  school_id: O,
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
  const named = { isNamedApprover: jest.fn(() => Promise.resolve(true)) };

  async function start(seed: Parameters<typeof deliveryStore>[0] = {}) {
    store = deliveryStore(seed);
    // Nest runs the lifecycle hook of the provided client; no database exists.
    jest.spyOn(store.db, 'onModuleInit').mockResolvedValue();
    const guard: CanActivate = {
      canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest();
        req.user = session;
        req.organizationScope = { tenantWide: false, organizationIds: [O] };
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
    ['get', `${BASE}/policy-drafts?school_id=${O}`, undefined],
    ['get', `${BASE}/policy-versions?school_id=${O}`, undefined],
    ['post', `${BASE}/observations`, observationBody],
    ['get', `${BASE}/observations?school_id=${O}&issue_id=${I}`, undefined],
  ] as const)('%s %s refuses while uncatalogued', async (verb, path, body) => {
    // Nothing is stored, so a route that read before refusing answers otherwise.
    const http = await start({ issues: [] });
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

  it('refuses a school outside the caller scope on every read', async () => {
    admitted();
    const http = await start();
    await http.get(`${BASE}/policy-versions?school_id=${O2}`).expect(404);
    await http
      .get(`${BASE}/observations?school_id=${O2}&issue_id=${I}`)
      .expect(404);
  });

  it("lists this school's drafts with their content for the approver", async () => {
    admitted();
    const http = await start();
    session = { sub: S, tenant_id: T };
    await http.post(`${BASE}/policy-drafts`).send(draftBody).expect(201);
    store.drafts.push({ ...store.drafts[0], id: 'theirs', tenant_id: T2 });
    session = { sub: A, tenant_id: T };
    const page = await http
      .get(`${BASE}/policy-drafts?school_id=${O}`)
      .expect(200);
    expect(page.body).toMatchObject({
      total: 1,
      page: 1,
      page_size: 20,
      items: [{ channels: ['email'], prepared_by: S }],
    });
    await http.get(`${BASE}/policy-drafts?school_id=${O2}`).expect(404);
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
    await http
      .get(`${BASE}/observations?school_id=${O}&issue_id=${I}`)
      .expect(404);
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
      .get(`${BASE}/policy-versions?school_id=${O}&page=2&page_size=2`)
      .expect(200);
    expect(page.body).toMatchObject({ total: 3, page: 2, page_size: 2 });
    expect(page.body.items.map((i: { id: string }) => i.id)).toEqual(['v1']);
    expect(page.body.items[0]).not.toHaveProperty('intent_digest');
    const seen = await http
      .get(`${BASE}/observations?school_id=${O}&issue_id=${I}`)
      .expect(200);
    expect(seen.body).toMatchObject({ total: 1, page: 1, page_size: 20 });
    await http
      .get(`${BASE}/policy-versions?school_id=${O}&page_size=101`)
      .expect(400);
  });
});
