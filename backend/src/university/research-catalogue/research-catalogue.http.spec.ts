/**
 * Feature 77 FR-025 to FR-028 over HTTP. Only credential verification, the
 * database and the audit writer are doubled; the pipes, guards, controller,
 * family admission and response projection are the shipped ones.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { academicSession } from '../../academic-publication/academic-factor.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { ResponseInterceptor } from '../../common/interceptors/response.interceptor';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ResearchCatalogueApproverPort,
  UnboundResearchCatalogueApprover,
} from './research-catalogue-approver.port';
import { ResearchCatalogueController } from './research-catalogue.controller';
import { ResearchCatalogueModule } from './research-catalogue.module';
import { ResearchCatalogueService } from './research-catalogue.service';
import {
  APPROVER,
  FakeDb,
  SCHOOL,
  TENANT,
  intent,
} from './research-catalogue.spec-helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(() => Promise.resolve({})),
}));

const BASE = `/university/research-catalogue/${SCHOOL}/activations`;
const BODY = {
  family: 'BP-RESEARCH-001',
  profile_version: '2027.1',
  reason: 'Board resolution 4',
  intent_id: intent(1),
};

let impersonator: string | undefined;
const signedIn = {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    academicSession(req, APPROVER, TENANT);
    req.user = {
      sub: APPROVER,
      tenant_id: TENANT,
      sessionId: 'session',
      actorSub: impersonator,
    };
    return true;
  },
};

describe('feature 77 research catalogue over HTTP', () => {
  let app: INestApplication;
  let db: FakeDb;
  let decision: jest.Mock;

  async function start(approver: object) {
    const module = await Test.createTestingModule({
      controllers: [ResearchCatalogueController],
      providers: [
        ResearchCatalogueService,
        { provide: ResearchCatalogueApproverPort, useValue: approver },
        { provide: PrismaService, useValue: db },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(signedIn)
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  }
  const http = () => request(app.getHttpServer());

  beforeEach(() => {
    db = new FakeDb();
    impersonator = undefined;
    decision = jest.fn().mockResolvedValue('NAMED_APPROVER');
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await app?.close();
  });

  it('the shipped module answers the release refusal: no profile admits BP-TERTIARY', async () => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      NODE_ENV: 'production',
    });
    const module = await Test.createTestingModule({
      imports: [ResearchCatalogueModule],
    })
      .overrideProvider(PrismaService)
      .useValue(db)
      .overrideGuard(SupabaseGuard)
      .useValue(signedIn)
      .compile();
    app = module.createNestApplication();
    await app.init();
    for (const res of [
      await http().get(BASE),
      await http().post(`${BASE}/drafts`).send(BODY),
      await http().post(BASE).send(BODY),
      await http()
        .post(`${BASE}/${intent(5)}/revoke`)
        .send({}),
    ]) {
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('RELEASE.OPERATION.DISABLED');
    }
  });

  it('with the unbound approver every route is 403 and nothing is written', async () => {
    await start(new UnboundResearchCatalogueApprover());
    for (const res of [
      await http().get(BASE),
      await http().post(`${BASE}/drafts`).send(BODY),
      await http().post(BASE).send(BODY),
      await http()
        .post(`${BASE}/${intent(5)}/revoke`)
        .send({ reason: 'No longer offered', intent_id: intent(2) }),
    ]) {
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('RESEARCH.AUTHORITY.MISSING');
    }
    expect(db.activations).toEqual([]);
  });

  it('the named approver activates, reads and revokes, and no stored column leaks', async () => {
    await start({
      decision,
      requireNamedApproverForWork: jest.fn().mockResolvedValue(undefined),
    });
    db.drafts.push({
      ...BODY,
      id: intent(8),
      drafted_by: intent(9),
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    const created = await http().post(BASE).send(BODY);
    expect(created.status).toBe(201);
    const id = (created.body.data as { id: string }).id;
    const page = await http().get(`${BASE}?limit=10`);
    expect(page.status).toBe(200);
    const revoked = await http()
      .post(`${BASE}/${id}/revoke`)
      .send({ reason: 'No longer offered', intent_id: intent(2) });
    expect(revoked.status).toBe(201);
    expect(revoked.body.data).toMatchObject({ id, live: false });
    expect(Object.keys(revoked.body.data as object).sort()).toEqual([
      'activated_at',
      'activated_by',
      'family',
      'id',
      'live',
      'profile_version',
      'reason',
      'revoke_reason',
      'revoked_at',
      'revoked_by',
    ]);
  });

  it.each([
    ['an unknown family', { ...BODY, family: 'BP-OTHER-001' }],
    ['a caller-chosen start time', { ...BODY, activated_at: '2030-01-01' }],
    ['a blank reason', { ...BODY, reason: '   ' }],
    ['a padded profile version', { ...BODY, profile_version: ' 2027.1' }],
    ['a long reason', { ...BODY, reason: 'x'.repeat(501) }],
    ['no intent', { ...BODY, intent_id: undefined }],
  ])('refuses %s with 400 and writes nothing', async (_what, body) => {
    await start({ decision });
    const res = await http().post(BASE).send(body);
    expect(res.status).toBe(400);
    expect(db.activations).toEqual([]);
  });

  it('refuses a school or activation id that is not a uuid, and a page over 100', async () => {
    await start({ decision });
    for (const res of [
      await http().get('/university/research-catalogue/abc/activations'),
      await http().post(`${BASE}/abc/revoke`).send(BODY),
      await http().get(`${BASE}?limit=101`),
    ]) {
      expect(res.status).toBe(400);
    }
  });

  it('refuses an impersonated session before the approver check or any read', async () => {
    await start({ decision });
    impersonator = intent(8);
    for (const res of [
      await http().get(BASE),
      await http().post(`${BASE}/drafts`).send(BODY),
      await http().post(BASE).send(BODY),
    ]) {
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('AUTH.IMPERSONATION.DENIED');
    }
    expect(decision).not.toHaveBeenCalled();
    expect(db.research_family_activations.findMany).not.toHaveBeenCalled();
  });
});
