/**
 * Feature 31 US-31.8 (J169): the real routes, guard, services and grant reader
 * over an in-memory store. The provider token check and the elevation read's
 * database are the stand-ins.
 */
import { Logger, ValidationPipe } from '@nestjs/common';
import type {
  ExecutionContext,
  HttpException,
  INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { of } from 'rxjs';
import request from 'supertest';
import { SupabaseGuard } from '../../../auth/supabase.guard';
import { PrismaService } from '../../../prisma/prisma.service';
import { ReportCardReleaseController } from './report-card-release.controller';
import { ReportCardReleaseGuard } from './report-card-release.guard';
import { ReportCardReleaseReadService } from './report-card-release.read.service';
import { ReportCardReleaseService } from './report-card-release.service';

import {
  DRAFTER,
  ELSEWHERE,
  LABEL_ONLY,
  OTHER_SCHOOL,
  RELEASER,
  SECTION,
  TENANT,
  TERM,
  u,
  world,
  type Row,
} from './report-card-release.spec-helper';

let app: INestApplication;
let w: ReturnType<typeof world>;
/** The errors the routes threw, and whether a stored answer is being replayed. */
let thrown: unknown[];
let stored: boolean;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
beforeEach(async () => {
  w = world();
  const moduleRef = await Test.createTestingModule({
    controllers: [ReportCardReleaseController],
    providers: [
      ReportCardReleaseGuard,
      ReportCardReleaseService,
      ReportCardReleaseReadService,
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
          tenant_id: req.headers['x-tenant'] ?? TENANT,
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
  thrown = [];
  stored = false;
  app.useGlobalInterceptors({
    intercept: (_context, next) => (stored ? of({}) : next.handle()),
  });
  app.useGlobalFilters({
    catch: (error: HttpException, host) => {
      thrown.push(error);
      host
        .switchToHttp()
        .getResponse()
        .status(error.getStatus())
        .send(error.getResponse());
    },
  });
  await app.init();
});
afterEach(() => app.close());

const base = '/report-cards/releases';
const run = {
  term_id: TERM,
  class_section_id: SECTION,
};
const http = () => request(app.getHttpServer());
const read = (person = DRAFTER) =>
  http().get(`${base}/recipients`).query(run).set('x-person', person);
const draft = async (person = DRAFTER, intent = u(70)) => {
  const { version } = (await read()).body;
  return http()
    .post(`${base}/drafts`)
    .set('x-person', person)
    .send({ ...run, intent_id: intent, version });
};
const release = (
  made: { id: string; version: string },
  person = RELEASER,
  intent = u(71),
) =>
  http()
    .post(`${base}/drafts/${made.id}/release`)
    .set('x-person', person)
    .send({ version: made.version, intent_id: intent });

describe('US-31.8 report card release', () => {
  it('AC-31.8-1 lists the run and who receives it, with the reason for the rest', async () => {
    const runs = await http().get(`${base}/runs`).set('x-person', DRAFTER);
    expect(runs.status).toBe(200);
    expect(runs.body.data).toEqual([
      expect.objectContaining({
        term_name: 'Term 1',
        class_section_name: '4A',
      }),
    ]);
    const page = await read();
    expect(page.status).toBe(200);
    expect(page.body.data.map((l: Row) => [l.name, l.reason])).toEqual([
      ['Amina Learner', null],
      ['Baraka Learner', 'no_guardian_link'],
    ]);
  });

  it('AC-31.8-3 AC-31.8-6 releases by a second person and stores one outcome per learner', async () => {
    const made = await draft();
    expect(made.status).toBe(201);
    const done = await release(made.body);
    expect(done.status).toBe(201);
    expect(done.body.state).toBe('RELEASED');
    expect(w.outcomes.map((o) => [o.outcome, o.reason])).toEqual([
      ['HELD_SENDING_OFF', null],
      ['NOT_SENT', 'no_guardian_link'],
    ]);
    const again = await release(made.body);
    expect(again.status).toBe(201);
    expect(w.outcomes).toHaveLength(2);
    const read1 = await http()
      .get(`${base}/${made.body.id}/outcomes`)
      .set('x-person', RELEASER);
    expect(read1.body.data).toHaveLength(2);
  });

  it.each([
    ['a disputed link', () => (w.links[0].state = 'disputed')],
    ['a withdrawn consent', () => (w.consents[0].granted = false)],
    ['an unanswered consent', () => w.consents.splice(0)],
    ['an ended link', () => (w.links[0].state = 'revoked')],
    [
      'the link moving to another school',
      () => (w.links[0].organization_id = OTHER_SCHOOL),
    ],
    [
      'the learner moving to another school',
      () => (w.students[0].organization_id = OTHER_SCHOOL),
    ],
  ])(
    'AC-31.8-4 addresses nothing after %s between draft and release',
    async (_c, change) => {
      const made = await draft();
      change();
      expect((await release(made.body)).status).toBe(201);
      expect(w.outcomes.every((o) => o.guardian_ids.length === 0)).toBe(true);
      expect(w.outcomes.every((o) => o.outcome === 'NOT_SENT')).toBe(true);
    },
  );

  it('AC-31.8-3 refuses the author, a changed run and an older draft', async () => {
    const first = await draft();
    const self = await release(first.body, DRAFTER);
    expect(self.status).toBe(403);
    const second = await draft(DRAFTER, u(72));
    expect((await release(first.body)).status).toBe(409);
    expect(
      (await release({ ...second.body, version: 'a'.repeat(64) })).status,
    ).toBe(409);
    expect(w.outcomes).toEqual([]);
  });

  it('AC-31.8-3 the same intent with other content is refused', async () => {
    const version = (await read()).body.version;
    await draft();
    const other = await http()
      .post(`${base}/drafts`)
      .set('x-person', RELEASER)
      .send({ ...run, intent_id: u(70), version });
    expect(other.status).toBe(409);
    expect(w.releases).toHaveLength(1);
  });

  it.each([
    ['no grant', u(14), {}, 403],
    ['a role label only', LABEL_ONLY, {}, 403],
    ['a grant at another school', ELSEWHERE, {}, 404],
    ['another tenant', DRAFTER, { 'x-tenant': u(9) }, 403],
    ['a support session', DRAFTER, { 'x-support': '1' }, 403],
  ])('AC-31.8-5 refuses %s', async (_case, person, headers, status) => {
    const response = await read(person).set(headers);
    expect(response.status).toBe(status);
  });

  it('AC-31.8-5 asks for the second factor, and reads it again before writing', async () => {
    w.elevated.delete(DRAFTER);
    const response = await read();
    expect(response.status).toBe(403);
    expect(response.body.code ?? response.body.error?.code).toBe(
      'SECURITY.STEP_UP.REQUIRED',
    );
  });

  it('AC-31.8-5 a grant ended before release leaves no outcome', async () => {
    const made = await draft();
    for (const g of w.grants)
      if (g.principal_id === RELEASER) w.revoked.add(g.id);
    expect((await release(made.body)).status).toBe(403);
    expect(w.outcomes).toEqual([]);
  });

  it.each([
    [
      'a grant that ended during the wait',
      () => w.grants.forEach((g) => w.revoked.add(g.id)),
    ],
    [
      'a second factor that ran out during the wait',
      () => w.elevated.delete(RELEASER),
    ],
  ])('AC-31.8-5 refuses %s and stays retryable', async (_case, change) => {
    const made = await draft();
    w.db.$executeRaw = () => {
      change();
      return Promise.resolve(0);
    };
    expect((await release(made.body)).status).toBe(403);
    expect(thrown[0]).toMatchObject({ provenNoEffect: true });
    expect(w.outcomes).toEqual([]);
    expect(w.releases[0].state).toBe('DRAFT');
  });

  it('AC-31.8-5 a stored answer is not replayed past a revoked grant', async () => {
    const made = await draft();
    stored = true;
    expect((await release(made.body)).status).toBe(201);
    w.grants.forEach((g) => w.revoked.add(g.id));
    expect((await release(made.body)).status).toBe(403);
  });
});
