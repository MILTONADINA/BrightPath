import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { academicSession } from '../../academic-publication/academic-factor.spec-helper';
import request from 'supertest';
import {
  at,
  OTHER,
  FOREIGN,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { ResearchCatalogueModule } from './research-catalogue.module';
import { ResearchCatalogueService } from './research-catalogue.service';
import { FakeDb, intent } from './research-catalogue.spec-helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(() => Promise.resolve({})),
}));

const path = `/university/research-catalogue/${SCHOOL}/activations`;
const body = {
  family: 'BP-RESEARCH-001',
  profile_version: 'v1',
  reason: 'Resolution',
  intent_id: intent(1),
};
const end = { reason: 'Withdrawn', intent_id: intent(2) };
const operations = ['school.named_approver.university.research_catalogue'];

describe('J022 FR-025 catalogue admission with access_grants only', () => {
  let app: INestApplication;
  let w: ReturnType<typeof world>;
  let catalogue: FakeDb;
  let actorSub: string | undefined;
  let person: string, proof: string, session: string;
  const reserved = jest.fn();
  const draft = (profile_version = 'v1', n = 11) =>
    http()
      .post(`${path}/drafts`)
      .send({ ...body, profile_version, intent_id: intent(n) });
  async function prepare(version = 'v1', n = 11) {
    person = OTHER;
    await draft(version, n).expect(201);
    person = PERSON;
  }
  const http = () => request(app.getHttpServer());
  const activate = () =>
    http().post(path).set('Idempotency-Key', body.intent_id).send(body);

  beforeEach(async () => {
    actorSub = undefined;
    person = PERSON;
    session = intent(70);
    proof = 'live';
    reserved.mockClear();
    w = world();
    w.seed({ principal_id: OTHER, role: 'teacher', operations: [] });
    w.nominated({ operations, principal_id: OTHER });
    w.db.user_roles.rows.splice(0);
    w.seed({ principal_id: PERSON, role: 'teacher', operations: [] });
    catalogue = new FakeDb();
    const query = w.db.$queryRaw;
    Object.assign(w.db, {
      research_family_drafts: catalogue.research_family_drafts,
      research_family_activations: catalogue.research_family_activations,
      research_family_activation_revocations:
        catalogue.research_family_activation_revocations,
      $queryRaw: (sql: Parameters<typeof query>[0] | TemplateStringsArray) =>
        Array.isArray(sql) && sql[0].includes('AS now')
          ? Promise.resolve([{ now: w.clock.now }])
          : 'sql' in sql && sql.sql.includes('auth_mfa_elevations')
            ? Promise.resolve(catalogue.elevation())
            : query(sql as Parameters<typeof query>[0]),
    });
    const module = await Test.createTestingModule({
      imports: [ResearchCatalogueModule],
    })
      .overrideProvider(PrismaService)
      .useValue(w.db)
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(ctx: ExecutionContext) {
          const req = ctx.switchToHttp().getRequest<{ user: object }>();
          academicSession(req, person, TENANT, proof);
          req.user = {
            sub: person,
            sessionId: session,
            tenant_id: TENANT,
            actorSub,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalInterceptors({
      intercept(_ctx, next) {
        reserved();
        return next.handle();
      },
    });
    await app.init();
  });
  afterEach(() => app.close());

  it.each(['missing', 'expired'])(
    'AC1 refuses %s factor before admission or replay',
    async (mode) => {
      w.nominated({ operations });
      proof = mode;
      for (const call of [
        activate,
        () => draft(),
        () =>
          http()
            .post(`${path}/${intent(3)}/revoke`)
            .send(end),
      ]) {
        const result = await call().expect(403);
        expect(result.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
      }
      expect(reserved).not.toHaveBeenCalled();
      expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
    },
  );

  it('AC1 requires the latest independently authored draft across sessions', async () => {
    w.nominated({ operations });
    await activate().expect(409);
    await draft().expect(201);
    await activate().expect(403);
    session = intent(71);
    await activate().expect(403);
    await prepare('v2', 12);
    await activate().expect(409);
    catalogue.drafts[1].drafted_by = null;
    await http()
      .post(path)
      .send({ ...body, profile_version: 'v2' })
      .expect(403);
    expect(catalogue.activations).toHaveLength(0);
  });

  it('AC2 validates before reservation and lists the school draft for another person', async () => {
    w.nominated({ operations });
    await http()
      .post(path)
      .set('Idempotency-Key', body.intent_id)
      .send({ ...body, reason: ' ' })
      .expect(400);
    expect(reserved).not.toHaveBeenCalled();
    await prepare();
    const choices = await http().get(path).expect(200);
    expect(choices.body.choices).toContainEqual({
      family: body.family,
      profile_version: 'v1',
    });
    await activate().expect(201);
    await activate().expect(201);
    expect(catalogue.activations).toHaveLength(1);
    expect(
      catalogue.research_family_activations.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          intent_id: body.intent_id,
        },
      }),
    );
  });

  it('activates, pages, revokes and refuses replay after expiry', async () => {
    const grant = w.nominated({ operations });
    await prepare();
    const created = await activate().expect(201);
    expect(created.body).toMatchObject({ live: true, activated_by: PERSON });
    expect(w.db.$executeRaw.mock.calls.length).toBeGreaterThanOrEqual(3);
    const { id } = created.body as { id: string };
    const history = await http().get(`${path}?limit=1`).expect(200);
    expect(history.body).toMatchObject({ items: [{ id, live: true }] });
    await http().post(`${path}/${id}/revoke`).send(end).expect(201);
    expect(
      catalogue.research_family_activation_revocations.findFirst,
    ).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        intent_id: end.intent_id,
      },
    });
    grant.effective_to = at(-1);
    await activate().expect(403);
    expect(catalogue.revocations).toHaveLength(1);
  });

  it.each(['activate', 'draft', 'revoke'])(
    'refuses %s if the nomination ends between admission and the transaction',
    async (act) => {
      const grant = w.nominated({ operations });
      w.db.$transaction.mockImplementationOnce((fn) => {
        grant.effective_to = at(-1);
        return fn(w.tx);
      });
      if (act === 'draft') await draft().expect(403);
      else if (act === 'revoke')
        await http()
          .post(`${path}/${intent(5)}/revoke`)
          .send(end)
          .expect(403);
      else await activate().expect(403);
      expect(catalogue.drafts).toHaveLength(0);
      expect(catalogue.activations).toHaveLength(0);
    },
  );

  it.each(['activate', 'draft', 'revoke'])(
    'refuses %s if the second factor runs out while it waits, and the same request works after a new proof',
    async (act) => {
      w.nominated({ operations });
      await prepare();
      let id = intent(5);
      if (act === 'revoke')
        id = ((await activate().expect(201)).body as { id: string }).id;
      const call = () =>
        act === 'draft'
          ? draft('v9', 19)
          : act === 'revoke'
            ? http().post(`${path}/${id}/revoke`).send(end)
            : activate();
      const before = [catalogue.drafts.length, catalogue.activations.length];
      w.db.$transaction.mockImplementationOnce((fn) => {
        catalogue.proven = false;
        return fn(w.tx);
      });
      const refused = await call().expect(403);
      expect(refused.body.code).toBe('SECURITY.STEP_UP.REQUIRED');
      expect([catalogue.drafts.length, catalogue.activations.length]).toEqual(
        before,
      );
      expect(catalogue.revocations).toHaveLength(0);
      catalogue.proven = true;
      await call().expect(201);
    },
  );

  it('AC-D a refusal before any write says so, and the same request works once the cause is gone', async () => {
    w.nominated({ operations });
    await prepare();
    await activate().expect(201);
    await prepare('v2', 12);
    const next = {
      ...body,
      profile_version: 'v2',
      intent_id: intent(4),
    };
    const write = jest.spyOn(ResearchCatalogueService.prototype, 'activate');
    await http().post(path).send(next).expect(409);
    await expect(write.mock.results[0].value).rejects.toMatchObject({
      provenNoEffect: true,
    });
    write.mockRestore();
    const [{ id }] = catalogue.activations;
    await http()
      .post(`${path}/${intent(9)}/revoke`)
      .send(end)
      .expect(404);
    await http().post(`${path}/${id}/revoke`).send(end).expect(201);
    await http().post(path).send(next).expect(201);
    expect(catalogue.activations).toHaveLength(2);
  });

  it('fails closed when nomination lookup fails', async () => {
    w.nominated({ operations });
    w.db.access_grants.findMany.mockRejectedValueOnce(new Error('unavailable'));
    await activate().expect(403);
    expect(w.db.$transaction).not.toHaveBeenCalled();
  });

  it.each(['missing', 'ended', 'school', 'tenant', 'role only', 'support'])(
    'refuses %s before catalogue reads',
    async (mode) => {
      if (mode === 'ended') w.nominated({ operations, effective_to: at(-1) });
      if (mode === 'school')
        w.nominated({ operations, organization_id: SIBLING });
      if (mode === 'tenant') w.nominated({ operations, tenant_id: FOREIGN });
      if (mode === 'role only')
        w.db.user_roles.rows.push({
          user_id: PERSON,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          role: 'school_administrator',
        });
      if (mode === 'support') {
        actorSub = intent(7);
        w.nominated({ operations });
      }
      await http().get(path).expect(403);
      await draft().expect(403);
      await activate().expect(403);
      await http()
        .post(`${path}/${intent(3)}/revoke`)
        .send(end)
        .expect(403);
      expect(w.db.$transaction).not.toHaveBeenCalled();
      expect(
        catalogue.research_family_activations.findMany,
      ).not.toHaveBeenCalled();
      if (actorSub) expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
    },
  );
});
