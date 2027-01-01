/**
 * Feature 31 AC-31.8-7..10 (J169): the consent routes and the release routes
 * over one store, each behind its real guard chain. The provider token check,
 * the role snapshot and the elevation read's database are the stand-ins.
 */
import { Logger, ValidationPipe } from '@nestjs/common';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../../../auth/supabase.guard';
import { ParentsConsentBatchController } from '../../../parents/parents-consent-batch.controller';
import { ParentsConsentsController } from '../../../parents/parents-consents.controller';
import { ParentsConsentsService } from '../../../parents/parents-consents.service';
import { ParentsService } from '../../../parents/parents.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { ReportCardReleaseController } from './report-card-release.controller';
import { ReportCardReleaseGuard } from './report-card-release.guard';
import { ReportCardReleaseReadService } from './report-card-release.read.service';
import { ReportCardReleaseService } from './report-card-release.service';
import {
  DRAFTER,
  GUARDIAN,
  GUARDIAN_USER,
  LEARNER,
  OTHER_SCHOOL,
  RELEASER,
  SCHOOL,
  SECTION,
  TENANT,
  TERM,
  u,
  world,
  type Row,
} from './report-card-release.spec-helper';

jest.mock('../../../auth/request-authorization-snapshot.helper', () => ({
  ...jest.requireActual<object>(
    '../../../auth/request-authorization-snapshot.helper',
  ),
  requestAuthorizationSnapshot: (
    _db: unknown,
    req: { user: { sub: string; role: string; leaf: string | null } },
  ) =>
    Promise.resolve({
      subjectId: req.user.sub,
      principalTenantId: '00000000-0000-4000-8000-000000000001',
      roleRows: [{ role: req.user.role, organization_id: null }],
      profile: { status: 'active' },
      tenantState: { inactive: false },
      sessionRevoked: false,
      mfa: { sessionProven: true },
      leafSchoolId: req.user.leaf,
    }),
}));

const ADMIN = u(15);
const [G_NO_CONSENT, G_DISPUTED, G_ELSEWHERE] = [u(32), u(34), u(36)];
const [U_NO_CONSENT, U_DISPUTED, U_ELSEWHERE] = [u(33), u(35), u(37)];

let app: INestApplication;
let w: ReturnType<typeof world>;
let consents: Row[];

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});

beforeEach(async () => {
  w = world();
  consents = w.consents;
  consents.splice(0); // Nobody has answered yet.
  const past = new Date('2020-01-01T00:00:00Z');
  const guardians = [
    [GUARDIAN, GUARDIAN_USER, 'Grace'],
    [G_NO_CONSENT, U_NO_CONSENT, 'Noel'],
    [G_DISPUTED, U_DISPUTED, 'Dina'],
    [G_ELSEWHERE, U_ELSEWHERE, 'Elsa'],
  ].map(([id, user_id, first_name]) => ({
    id,
    tenant_id: TENANT,
    user_id,
    first_name,
    last_name: 'Parent',
  }));
  const linked = (party_id: string, extra: Row) => ({
    ...w.links[0],
    id: `link-${party_id}`,
    party_id,
    effective_from: past,
    ...extra,
  });
  w.links.push(
    linked(G_NO_CONSENT, {}),
    linked(G_DISPUTED, { state: 'disputed' }),
    linked(G_ELSEWHERE, { organization_id: OTHER_SCHOOL }),
  );
  const matching = (where: Row) =>
    consents.filter((c) =>
      ['tenant_id', 'parent_id', 'student_id', 'consent_type', 'id'].every(
        (k) => where[k] === undefined || c[k] === where[k],
      ),
    );
  w.db.guardians = {
    findMany: ({ where }: Row) =>
      Promise.resolve(
        guardians.filter((g) =>
          where.id ? (where.id.in as string[]).includes(g.id) : false,
        ),
      ),
    findFirst: ({ where }: Row) =>
      Promise.resolve(
        guardians.find((g) => g.user_id === where.user_id) ?? null,
      ),
  };
  // Own-guardian lookup of the releaser finds nobody: staff are not guardians.
  const own = w.db.guardians.findMany;
  w.db.guardians.findMany = (args: Row) =>
    args.where.user_id ? Promise.resolve([]) : own(args);
  w.db.user_roles = {
    findMany: () => Promise.resolve([{ role: 'admin', organization_id: null }]),
  };
  w.db.parental_consents = {
    findMany: ({ where }: Row) =>
      Promise.resolve(
        consents.filter((c) =>
          (where.student_id.in as string[]).includes(c.student_id as string),
        ),
      ),
    findFirst: ({ where }: Row) => Promise.resolve(matching(where)[0] ?? null),
    updateMany: ({ where, data }: Row) => {
      const found = matching(where);
      found.forEach((c) => Object.assign(c, data));
      return Promise.resolve({ count: found.length });
    },
    create: ({ data }: Row) => {
      const row = { id: u(80 + consents.length), created_at: 1, ...data };
      consents.push(row);
      return Promise.resolve(row);
    },
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [
      ReportCardReleaseController,
      ParentsConsentsController,
      ParentsConsentBatchController,
    ],
    providers: [
      ReportCardReleaseGuard,
      ReportCardReleaseService,
      ReportCardReleaseReadService,
      ParentsConsentsService,
      {
        provide: ParentsService,
        inject: [ParentsConsentsService],
        useFactory: (s: ParentsConsentsService) => ({
          grantConsent: s.grantConsent.bind(s),
          respondToConsent: s.respondToConsent.bind(s),
        }),
      },
      { provide: PrismaService, useValue: w.db },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest();
        const sub = req.headers['x-person'] as string;
        req.user = {
          sub,
          sessionId: 's',
          tenant_id: TENANT,
          role: sub === ADMIN ? 'admin' : 'parent',
          leaf: (req.headers['x-leaf'] as string | undefined) ?? null,
        };
        if (req.headers['x-support']) req.user.actorSub = u(99);
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
});
afterEach(() => app.close());

const base = '/report-cards/releases';
const run = { term_id: TERM, class_section_id: SECTION };
const http = () => request(app.getHttpServer());
const answer = (granted: boolean, user = GUARDIAN_USER, actor = user) =>
  http().post(`/parents/${user}/consents/grant`).set('x-person', actor).send({
    studentId: LEARNER,
    consentType: 'report_card_delivery',
    granted,
  });
const read = () =>
  http().get(`${base}/recipients`).query(run).set('x-person', DRAFTER);
const draft = async (intent = u(70)) => {
  const { version } = (await read()).body;
  const made = await http()
    .post(`${base}/drafts`)
    .set('x-person', DRAFTER)
    .send({ ...run, intent_id: intent, version });
  return made.body as { id: string; version: string };
};
const release = (made: { id: string; version: string }, intent = u(71)) =>
  http()
    .post(`${base}/drafts/${made.id}/release`)
    .set('x-person', RELEASER)
    .send({ version: made.version, intent_id: intent });

describe('J169 consent and journey', () => {
  it('AC-31.8-9a AC1: consent given, drafted, released: held for that guardian only', async () => {
    expect((await answer(true)).status).toBe(201);
    expect((await answer(true, U_DISPUTED)).status).toBe(201);
    expect((await answer(true, U_ELSEWHERE)).status).toBe(201);
    const page = await read();
    const amina = page.body.data[0];
    expect(
      amina.guardians.map((g: Row) => [g.name, g.receives, g.reason]),
    ).toEqual([
      ['Grace Parent', true, null],
      ['Noel Parent', false, 'no_consent'],
      ['Dina Parent', false, 'link_disputed'],
    ]);
    expect((await release(await draft())).status).toBe(201);
    expect(w.outcomes[0]).toMatchObject({
      outcome: 'HELD_SENDING_OFF',
      guardian_ids: [GUARDIAN],
    });
  });

  it('AC-31.8-7 AC3: consent withdrawn between draft and release addresses nothing', async () => {
    await answer(true);
    const made = await draft();
    expect((await answer(false)).status).toBe(201);
    expect((await release(made)).status).toBe(201);
    expect(w.outcomes.every((o) => o.outcome === 'NOT_SENT')).toBe(true);
    expect(w.outcomes.every((o) => o.guardian_ids.length === 0)).toBe(true);
  });

  it.each([
    ['a school administrator', ADMIN, {}],
    ['a support session as the guardian', GUARDIAN_USER, { 'x-support': '1' }],
  ])(
    'AC-31.8-8 refuses %s on every consent route',
    async (_c, actor, headers) => {
      const single = await answer(true, GUARDIAN_USER, actor).set(headers);
      const batch = await http()
        .post(`/parents/${GUARDIAN_USER}/consents/grant-batch`)
        .set('x-person', actor)
        .set(headers)
        .send({
          decisions: [
            {
              studentId: LEARNER,
              consentType: 'report_card_delivery',
              granted: true,
            },
          ],
        });
      expect([single.status, batch.status]).toEqual([403, 403]);
      expect(consents).toEqual([]);
    },
  );

  it('AC-31.8-8 refuses another person answering a stored report card record', async () => {
    await answer(false);
    const response = await http()
      .post(`/parents/consents/${consents[0].id}/respond`)
      .set('x-person', ADMIN)
      .send({ response: 'approved' });
    expect(response.status).toBe(403);
    expect(consents[0].granted).toBe(false);
  });

  it('AC-31.8-8 leaves a malformed record id to the route, which answers 400', async () => {
    const response = await http()
      .post('/parents/consents/not-an-id/respond')
      .set('x-person', ADMIN)
      .send({ response: 'approved' });
    expect(response.status).toBe(400);
  });

  it('AC-31.8-9 narrows to the acting school for a person with grants at two', async () => {
    for (const g of w.grants.filter((x) => x.principal_id === DRAFTER))
      w.grants.push({
        ...g,
        id: `second-${g.id}`,
        organization_id: OTHER_SCHOOL,
      });
    expect((await read()).status).toBe(403); // No single acting school.
    expect((await read().set('x-school-id', SCHOOL)).status).toBe(200);
    expect((await read().set('x-leaf', SCHOOL)).status).toBe(200);
    expect((await read().set('x-school-id', OTHER_SCHOOL)).status).toBe(404);
    expect((await read().set('x-school-id', u(98))).status).toBe(403);
  });

  it('AC-31.8-10 refuses a release intent another draft already used', async () => {
    const first = await draft();
    expect((await release(first)).status).toBe(201);
    const second = await draft(u(72));
    expect((await release(second)).status).toBe(409);
    expect(w.releases[1].state).toBe('DRAFT');
  });
});
