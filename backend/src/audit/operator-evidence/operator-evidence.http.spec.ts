/**
 * Feature 55 US-55.5 (J140): the real HTTP routes, controller, access service,
 * grant adapter, source resolver and signed-roster check over an in-memory
 * store. The provider token check is the one stand-in.
 */
import { Logger, ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { operatorGrantTables } from '../../auth/role-grants/authority-source.operator-grant.spec-helper';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import {
  OPERATOR,
  elevationWorld,
} from '../../auth/role-grants/authority-source.route.spec-helper';
import { NOW } from '../../auth/role-grants/authority-source.spec-helper';
import { RoleGrantCohortProfilesGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../../auth/role-grants/role-grant.resolver';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  COHORT_PROFILE_STEP_UP,
} from '../../cohort-profiles/cohort-profiles-capability.port';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { AbuseBudgetService } from '../../common/abuse-budget/abuse-budget.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ApiProviderObservabilityService } from '../api-provider-observability.service';
import { ProductionSignalService } from '../production-signal.service';
import { OperatorEvidenceController } from './operator-evidence.controller';
import { OperatorEvidenceService } from './operator-evidence.service';

const CAPABILITY = 'ops.operation_evidence.record';
const OPERATION = 'audit.operation_evidence.read';
const COMMIT = 'c'.repeat(40);
const OUTSIDER = '55555555-5555-4555-8555-555555555555';

beforeAll(() => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate'] });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

type Row = Record<string, any>;

function store(grantHolders: () => string[]) {
  const links: Row[] = [];
  const records: Row[] = [];
  const recordOf = (link: Row) => records.find((r) => r.id === link.id);
  const current = (link: Row) =>
    !!recordOf(link) && !records.some((r) => r.supersedes_id === link.id);
  const matches = (link: Row, where: Row) =>
    Object.entries(where).every(([key, value]) =>
      key === 'operator_record' ? current(link) : link[key] === value,
    );
  const joined = (link: Row) => ({ ...link, operator_record: recordOf(link) });
  const grantTables = operatorGrantTables(grantHolders);
  const db: Row = {
    ...grantTables,
    profiles: {
      ...grantTables.profiles,
      findFirst: ({ where }: Row) =>
        Promise.resolve(
          where.id === OPERATOR
            ? { status: 'active', archived_at: null }
            : null,
        ),
    },
    access_grant_revocations: { findMany: () => Promise.resolve([]) },
    operation_evidence_links: {
      findMany: ({ where }: Row) =>
        Promise.resolve(links.filter((l) => matches(l, where)).map(joined)),
      findFirst: ({ where }: Row) =>
        Promise.resolve(links.find((l) => matches(l, where)) ?? null),
      create: ({ data }: Row) => {
        links.push(data);
        return Promise.resolve(data);
      },
    },
    operation_evidence_operator_records: {
      findUnique: ({ where }: Row) => {
        const row = records.find((r) => r.intent_id === where.intent_id);
        return Promise.resolve(
          row ? { ...row, link: links.find((l) => l.id === row.id) } : null,
        );
      },
      create: ({ data }: Row) => {
        records.push(data);
        return Promise.resolve(data);
      },
    },
    $executeRaw: () => Promise.resolve(1),
  };
  db.$transaction = (work: (tx: Row) => unknown) => work(db);
  return { db, links, records };
}

async function world(
  options: {
    rostered?: boolean;
    platformGrant?: boolean;
    commit?: string;
    stepUp?: boolean;
    stepUpAfterLock?: boolean;
    grantAfterLock?: boolean;
  } = {},
) {
  const w = elevationWorld('operator', CAPABILITY, options);
  let holds = options.platformGrant !== false;
  const data = store(() => (holds ? [OPERATOR] : []));
  const user: { sub: string; actorSub?: string } = { sub: OPERATOR };
  const module = await Test.createTestingModule({
    controllers: [OperatorEvidenceController],
    providers: [
      OperatorEvidenceService,
      CohortProfilesAccessService,
      RoleGrantCohortProfilesGrants,
      ApiProviderObservabilityService,
      {
        provide: COHORT_PROFILE_CAPABILITY_GRANTS,
        useExisting: RoleGrantCohortProfilesGrants,
      },
      {
        provide: COHORT_PROFILE_STEP_UP,
        useValue: {
          hasFreshElevation: (
            _a: string,
            _c: string,
            _r: unknown,
            tx?: unknown,
          ) =>
            Promise.resolve(
              tx ? (options.stepUpAfterLock ?? true) : (options.stepUp ?? true),
            ),
        },
      },
      { provide: AuthoritySourceResolver, useValue: w.resolver },
      { provide: RoleGrantResolver, useValue: {} },
      { provide: PrismaService, useValue: data.db },
      {
        provide: ConfigService,
        useValue: {
          get: (key: string) =>
            key === 'VERCEL_GIT_COMMIT_SHA'
              ? (options.commit ?? COMMIT)
              : undefined,
        },
      },
      {
        provide: ProductionSignalService,
        useValue: { record: () => undefined },
      },
      {
        provide: AbuseBudgetService,
        useValue: { reserve: () => Promise.resolve({ allowed: true }) },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: any) => {
        context.switchToHttp().getRequest().user = { ...user };
        return true;
      },
    })
    .compile();
  const app: INestApplication = module.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  if (options.grantAfterLock === false) {
    // The grant ends while the writer waits for the lock.
    data.db.$executeRaw = () => {
      holds = false;
      return Promise.resolve(1);
    };
  }
  return { app, data, user, http: () => request(app.getHttpServer()) };
}

const body = (extra: Row = {}) => ({
  intent_id: '66666666-6666-4666-8666-666666666666',
  operation_id: OPERATION,
  link_kind: 'evidence',
  evidence_kind: 'contract_test',
  result_digest: 'a'.repeat(64),
  ...extra,
});
const PATH = '/audit/operation-evidence';

describe('US-55.5 operator operation evidence', () => {
  it('records a digest for the running build and shows it as present', async () => {
    const w = await world();
    const made = await w.http().post(`${PATH}/records`).send(body());
    expect(made.status).toBe(201);
    const read = await w
      .http()
      .get(`${PATH}/records`)
      .query({ operation_id: OPERATION });
    expect(read.body.verdict.evidence.contract_test).toBe('present');
    expect(read.body.verdict.evidence.dto_test).toBe('missing');
    expect(read.body.records).toHaveLength(1);
    expect(w.data.links[0].reference).toBe(`sha256:${'a'.repeat(64)}`);
    const page = await w.http().get(`${PATH}/catalogue`).query({ limit: 2 });
    expect(page.body.data).toHaveLength(2);
  });

  it('replays the same intent and refuses it with other content', async () => {
    const w = await world();
    await w.http().post(`${PATH}/records`).send(body()).expect(201);
    const again = await w.http().post(`${PATH}/records`).send(body());
    expect(again.body.replayed).toBe(true);
    await w
      .http()
      .post(`${PATH}/records`)
      .send(body({ result_digest: 'b'.repeat(64) }))
      .expect(409);
    expect(w.data.links).toHaveLength(1);
  });

  it('supersedes only the current record, which stays stored', async () => {
    const w = await world();
    const first = await w.http().post(`${PATH}/records`).send(body());
    const next = body({
      intent_id: '77777777-7777-4777-8777-777777777777',
      result_digest: 'b'.repeat(64),
    });
    await w.http().post(`${PATH}/records`).send(next).expect(409);
    await w
      .http()
      .post(`${PATH}/records`)
      .send({ ...next, supersedes_id: first.body.record.id })
      .expect(201);
    expect(w.data.links).toHaveLength(2);
    const read = await w
      .http()
      .get(`${PATH}/records`)
      .query({ operation_id: OPERATION });
    expect(read.body.records.map((r: Row) => r.result_digest)).toEqual([
      'b'.repeat(64),
    ]);
  });

  it.each([
    ['no stored grant', { platformGrant: false }],
    ['a role label and no roster duty', { rostered: false }],
    ['a missing step-up', { stepUp: false }],
    ['a step-up that ran out during the wait', { stepUpAfterLock: false }],
    ['a grant that ended during the wait', { grantAfterLock: false }],
  ])('refuses %s and writes nothing', async (_name, options) => {
    const w = await world(options);
    await w.http().post(`${PATH}/records`).send(body()).expect(403);
    expect(w.data.links).toHaveLength(0);
  });

  it('refuses another person and a support session on every route', async () => {
    for (const change of [{ sub: OUTSIDER }, { actorSub: OUTSIDER }]) {
      const w = await world();
      Object.assign(w.user, change);
      await w.http().get(PATH).expect(403);
      await w.http().get(`${PATH}/catalogue`).expect(403);
      await w.http().post(`${PATH}/records`).send(body()).expect(403);
      expect(w.data.links).toHaveLength(0);
    }
  });

  it.each([undefined, 'not-a-commit'])(
    'refuses to write when the build commit is %s',
    async (commit) => {
      const w = await world({ commit: commit ?? '' });
      await w.http().post(`${PATH}/records`).send(body()).expect(503);
      expect(w.data.links).toHaveLength(0);
    },
  );

  it('accepts a digest and a kind only', async () => {
    const w = await world();
    for (const bad of [
      { result_digest: 'https://example.test/result' },
      { reference: 'https://example.test/result' },
      { evidence_kind: undefined },
    ]) {
      const answer = await w.http().post(`${PATH}/records`).send(body(bad));
      expect(answer.status).toBeGreaterThanOrEqual(400);
    }
    expect(w.data.links).toHaveLength(0);
  });
});
