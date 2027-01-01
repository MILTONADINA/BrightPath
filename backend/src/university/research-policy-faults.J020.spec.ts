/**
 * J020 / J021 / J093 (feature 77 FR-029): the four faults of a two-person write,
 * over the real routes and guard chain, from a school with no policy. Only the
 * database and the session are doubled.
 */
import { Module, ValidationPipe } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { Server } from 'node:http';
import request from 'supertest';
import {
  moduleOver,
  PERSON,
  SCHOOL,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { publicationInForce } from './examination-policies/published-policy.helper';
import type { PolicyFamily } from './examination-policies/policy-values.helper';
import { values } from './examination-policies/policy-test.spec-helper';
import {
  approverWorld,
  atDay,
  PROGRAMME,
  SECOND,
  sent,
} from './research-policy-world.spec-helper';
import { UniversityModule } from './university.module';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({}),
}));
import { loadCapstoneRule } from './university-research-capstone.helper';

const ROOT = '/university/governance/research-policies';
const DRAFT = 'university.research_policy.draft';
const PUBLISH = 'university.research_policy.publish';
const FAMILIES: PolicyFamily[] = [
  'decision_vocabularies',
  'examiner_rules',
  'capstone_rules',
];

@Module({
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
class Validation {}

@Module({
  providers: [{ provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor }],
})
class WithInterceptor {}

async function call(
  built: GrantWorld,
  path: string,
  body: object,
  sub: string,
) {
  const app = await moduleOver(
    built,
    [UniversityModule, Validation, WithInterceptor],
    { sub, sessionId: 'session-1' },
  );
  try {
    const server: unknown = app.getHttpServer();
    if (!(server instanceof Server)) throw new Error('HTTP server required');
    return await request(server)
      .post(`${ROOT}/${path}`)
      .set('Idempotency-Key', (body as { intent_id: string }).intent_id)
      .send(body);
  } finally {
    await app.close();
  }
}

/** PERSON holds only the draft grant, SECOND only the publish grant. */
function world(family: PolicyFamily) {
  const built = approverWorld([family]);
  const draftGrant = built.named(DRAFT);
  const publishGrant = built.named(PUBLISH, { principal_id: SECOND });
  return { built, draftGrant, publishGrant };
}

/** Runs `change` once the school's programme row is locked. */
function afterLock(built: GrantWorld, change: () => void) {
  const raw = built.db.$queryRaw as (query: unknown) => Promise<unknown>;
  built.db.$queryRaw = async (query: unknown) => {
    const answer = await raw(query);
    if (JSON.stringify(query).includes('FOR UPDATE OF p')) change();
    return answer;
  };
}

const events = (built: GrantWorld) => built.rows('research_policy_events');

const draftOf = async (built: GrantWorld, family: PolicyFamily) => {
  const window = sent('2030-02-01');
  const drafted = await call(
    built,
    `${family}/drafts`,
    { ...window, values: values[family] },
    PERSON,
  );
  expect(drafted.status).toBe(200);
  return (drafted.body as { id: string }).id;
};

beforeEach(() => {
  atDay('2030-01-01');
  jest
    .spyOn(IdempotencyInterceptor.prototype as never, 'reserve' as never)
    .mockResolvedValue({ state: 'reserved' } as never);
  jest
    .spyOn(IdempotencyInterceptor.prototype as never, 'complete' as never)
    .mockResolvedValue(undefined as never);
  jest
    .spyOn(
      IdempotencyInterceptor.prototype as never,
      'settleHandlerError' as never,
    )
    .mockResolvedValue(undefined as never);
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe.each(FAMILIES)('the policy family %s', (family) => {
  it('is drafted by one person, published by another and then read', async () => {
    const { built } = world(family);
    const scope = {
      tenantId: '10000000-0000-4000-8000-000000000001',
      organizationId: SCHOOL,
      programId: PROGRAMME,
    };
    const inForce = () =>
      publicationInForce(
        built.db as never,
        scope,
        family,
        new Date('2030-02-02T00:00:00Z'),
      );
    // J093: the capstone gate's own rule loader is the consumer.
    const ruleUsed = () =>
      loadCapstoneRule(
        built.db as never,
        scope as never,
        new Date('2030-02-02T00:00:00Z'),
      );
    const draft = await draftOf(built, family);
    expect(await inForce()).toBeNull();
    if (family === 'capstone_rules') expect(await ruleUsed()).toBeNull();
    const published = await call(
      built,
      `${family}/publications`,
      { ...sent('2030-02-01'), draft_id: draft },
      SECOND,
    );
    expect(published.status).toBe(200);
    expect((await inForce())?.id).toBe((published.body as { id: string }).id);
    if (family === 'capstone_rules')
      expect((await ruleUsed())?.rule).toMatchObject({ version: '1' });
    expect(built.rows(family).map((row) => row.id)).toEqual([
      (published.body as { id: string }).id,
    ]);
    const app = await moduleOver(built, [UniversityModule, Validation], {
      sessionId: 'session-1',
    });
    built.named('university.research_policy.read');
    const listed = await request(app.getHttpServer() as Server)
      .get(`${ROOT}/${family}/drafts`)
      .query({ organization_id: SCHOOL, programme_id: PROGRAMME });
    await app.close();
    expect(listed.status).toBe(200);
    expect(listed.text).toContain('"action":"publish"');
  });

  it('refuses a draft whose grant ended while it waited for the lock', async () => {
    const { built, draftGrant } = world(family);
    afterLock(built, () => built.revoke(draftGrant));
    const answer = await call(
      built,
      `${family}/drafts`,
      { ...sent('2030-02-01'), values: values[family] },
      PERSON,
    );
    expect(answer.status).toBe(403);
    expect(events(built)).toHaveLength(0);
  });

  it('refuses a publication whose grant ended while it waited', async () => {
    const { built, publishGrant } = world(family);
    const draft = await draftOf(built, family);
    afterLock(built, () => built.revoke(publishGrant));
    const answer = await call(
      built,
      `${family}/publications`,
      { ...sent('2030-02-01'), draft_id: draft },
      SECOND,
    );
    expect(answer.status).toBe(403);
    expect(events(built)).toHaveLength(1);
    expect(built.rows(family)).toHaveLength(0);
  });
});

describe('the second factor, read again after the lock', () => {
  it('refuses a publication whose proof ran out during the wait', async () => {
    const { built } = world('examiner_rules');
    const draft = await draftOf(built, 'examiner_rules');
    afterLock(built, () => {
      const raw = built.db.$queryRaw as (query: unknown) => Promise<unknown>;
      built.db.$queryRaw = (query: unknown) =>
        JSON.stringify(query).includes('mfa_factors')
          ? Promise.resolve([{ has_verified_factor: true }])
          : raw(query);
    });
    const answer = await call(
      built,
      'examiner_rules/publications',
      { ...sent('2030-02-01'), draft_id: draft },
      SECOND,
    );
    expect(answer.status).toBe(403);
    expect(answer.text).toContain('STEP_UP');
    expect(events(built)).toHaveLength(1);
  });
});

describe('a refusal before the first write', () => {
  it.each([
    [
      'self publication',
      async (built: GrantWorld, draft: string) => {
        built.named(PUBLISH);
        return call(
          built,
          'examiner_rules/publications',
          { ...sent('2030-02-01'), draft_id: draft },
          PERSON,
        );
      },
    ],
    [
      'a draft id that is not the newest',
      (built: GrantWorld) =>
        call(
          built,
          'examiner_rules/publications',
          {
            ...sent('2030-02-01'),
            draft_id: '50000000-0000-4000-8000-000000000009',
          },
          SECOND,
        ),
    ],
  ])('is marked as proven without effect: %s', async (_name, act) => {
    const { built } = world('examiner_rules');
    const draft = await draftOf(built, 'examiner_rules');
    const settled: unknown[] = [];
    jest
      .spyOn(IdempotencyInterceptor.prototype as never, 'reserve' as never)
      .mockResolvedValue({ state: 'reserved' } as never);
    jest
      .spyOn(
        IdempotencyInterceptor.prototype as never,
        'settleHandlerError' as never,
      )
      .mockImplementation(((...args: unknown[]) => {
        settled.push(args[4]);
        return Promise.resolve();
      }) as never);
    const answer = await act(built, draft);
    expect(answer.status).toBeGreaterThanOrEqual(400);
    expect(settled).toEqual([
      expect.objectContaining({ provenNoEffect: true }),
    ]);
    expect(events(built)).toHaveLength(1);
  });
});

describe('a stored answer', () => {
  it('is not served after the publisher stopped being a named approver', async () => {
    const { built } = world('examiner_rules');
    const draft = await draftOf(built, 'examiner_rules');
    const answers = new Map<string, unknown>();
    jest
      .spyOn(IdempotencyInterceptor.prototype as never, 'reserve' as never)
      .mockImplementation(((key: string) =>
        Promise.resolve(
          answers.has(key)
            ? { state: 'completed', response: answers.get(key) }
            : { state: 'reserved' },
        )) as never);
    jest
      .spyOn(IdempotencyInterceptor.prototype as never, 'complete' as never)
      .mockImplementation(((
        key: string,
        _tenant: string,
        _request: string,
        _principal: string,
        response: unknown,
      ) => {
        answers.set(key, response);
        return Promise.resolve();
      }) as never);
    const body = { ...sent('2030-02-01'), draft_id: draft };
    const send = () => call(built, 'examiner_rules/publications', body, SECOND);
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(200);
    const nomination = built
      .rows('access_grants')
      .find(
        (row) =>
          row.principal_id === SECOND &&
          String(row.operations).includes('school.named_approver.'),
      );
    (nomination as Row).effective_to = new Date('2020-01-02T00:00:00Z');
    expect((await send()).status).toBe(403);
  });
});
