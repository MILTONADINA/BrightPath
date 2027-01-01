/**
 * J084 (feature 02 STRUCT-PROG-006/007): a person holding only the stored grant
 * drafts, another publishes, and the programme is then offerable. Real routes
 * and guard chain; only the database and the session are doubled.
 */
import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import type { Server } from 'node:http';
import request from 'supertest';
import {
  moduleOver,
  OTHER_TENANT,
  PERSON,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import {
  approverWorld,
  SECOND,
} from '../university/research-policy-world.spec-helper';
import { requireOfferableProgramme } from './academic-programme-read.helper';
import { InstitutionRulesModule } from './institution-rules.module';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({}),
}));

const DRAFT = 'academic.programme.draft';
const PUBLISH = 'academic.programme.publish';
const ROOT = '/university/programmes';
const DEPARTMENT = '70000000-0000-4000-8000-000000000001';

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

const body = (extra: Row = {}) => ({
  organization_id: SCHOOL,
  department_id: DEPARTMENT,
  code: 'BSC-AGR',
  name: 'Agriculture',
  program_type: 'degree',
  duration_years: '4.0',
  total_credits: 480,
  is_offered: true,
  effective_from: '2020-01-01T00:00:00Z',
  base_version: 0,
  reason: 'senate minute 7',
  ...extra,
});

async function send(
  built: GrantWorld,
  method: 'get' | 'post',
  path: string,
  data: object,
  options: { sub?: string; key?: string; user?: Row } = {},
) {
  const app = await moduleOver(built, [InstitutionRulesModule, Validation], {
    sub: options.sub ?? PERSON,
    sessionId: 'session-1',
    ...options.user,
  });
  try {
    const server = app.getHttpServer() as Server;
    const url = `${ROOT}${path}`;
    if (method === 'get') return await request(server).get(url).query(data);
    return await request(server)
      .post(url)
      .set('Idempotency-Key', options.key ?? `k-${path}-${options.sub ?? 'a'}`)
      .send(data);
  } finally {
    await app.close();
  }
}

/** An empty school: one department, no programme; PERSON and SECOND are staff. */
function school(): GrantWorld {
  const built = approverWorld(['institution.programme']);
  built.rows('academic_departments').push({
    id: DEPARTMENT,
    tenant_id: TENANT,
    name: 'Crop science',
    code: 'CS',
    faculties: { tenant_id: TENANT, organization_id: SCHOOL },
  });
  return built;
}

/** The grouped read of STRUCT-PROG-003, which the shared double lacks. */
function groupable(built: GrantWorld) {
  const table = built.db.academic_programme_versions as Row;
  table.groupBy = () => {
    const newest = new Map<unknown, number>();
    for (const row of versions(built))
      newest.set(
        row.programme_id,
        Math.max(newest.get(row.programme_id) ?? 0, row.version_no as number),
      );
    return Promise.resolve(
      [...newest].map(([programme_id, version_no]) => ({
        programme_id,
        _max: { version_no },
      })),
    );
  };
}

function both(built: GrantWorld) {
  return {
    draft: built.named(DRAFT),
    publish: built.named(PUBLISH, { principal_id: SECOND }),
  };
}

const drafts = (built: GrantWorld) => built.rows('academic_programme_drafts');
const versions = (built: GrantWorld) =>
  built.rows('academic_programme_versions');

/** Runs `change` as the writing transaction opens. */
function duringWrite(built: GrantWorld, change: () => void) {
  const open = built.db.$transaction as (work: unknown) => Promise<unknown>;
  built.db.$transaction = (work: unknown) => {
    change();
    return open(work);
  };
}

const drafted = async (built: GrantWorld) => {
  const answer = await send(built, 'post', '/drafts', body());
  expect(answer.status).toBe(201);
  return ((answer.body as { data?: Row }).data ?? (answer.body as Row))
    .id as string;
};
const publish = (built: GrantWorld, id: string, sub = SECOND) =>
  send(
    built,
    'post',
    `/drafts/${id}/publish`,
    { organization_id: SCHOOL },
    { sub },
  );

describe('academic programme by stored grants', () => {
  it('is drafted by one holder, published by another and then offerable', async () => {
    const built = school();
    both(built);
    groupable(built);
    const departments = await send(built, 'get', '/draft-choices/departments', {
      organization_id: SCHOOL,
    });
    expect(departments.status).toBe(200);
    expect(departments.text).toContain(DEPARTMENT);
    const id = await drafted(built);
    const answer = await publish(built, id);
    expect(answer.status).toBe(201);
    const record = built.rows('academic_programs')[0];
    record.academic_departments = {
      tenant_id: TENANT,
      faculties: { tenant_id: TENANT, organization_id: SCHOOL },
    };
    await expect(
      requireOfferableProgramme(built.db as never, {
        tenantId: TENANT,
        organizationId: SCHOOL,
        programmeId: record.id as string,
      }),
    ).resolves.toBeDefined();
  });

  it.each(refusals(DRAFT))(
    'refuses a draft with %s',
    async (_name, arrange) => {
      const built = school();
      arrange(built);
      const answer = await send(built, 'post', '/drafts', body());
      expect([403, 404]).toContain(answer.status);
      expect(drafts(built)).toHaveLength(0);
    },
  );

  it.each([
    ['a support session', { actorSub: SECOND, impersonationSessionId: SECOND }],
    ['another tenant', { tenant_id: OTHER_TENANT }],
  ])('refuses a draft from %s', async (_name, user) => {
    const built = school();
    both(built);
    const answer = await send(built, 'post', '/drafts', body(), { user });
    expect([403, 404]).toContain(answer.status);
    expect(drafts(built)).toHaveLength(0);
  });

  it('refuses a draft naming a school where the grant is not held', async () => {
    const built = school();
    both(built);
    const answer = await send(
      built,
      'post',
      '/drafts',
      body({ organization_id: SIBLING }),
    );
    expect([403, 404]).toContain(answer.status);
    expect(drafts(built)).toHaveLength(0);
  });

  it('refuses a draft without this session second factor', async () => {
    const built = school();
    both(built);
    const raw = built.db.$queryRaw as (query: unknown) => Promise<unknown>;
    built.db.$queryRaw = (query: unknown) =>
      JSON.stringify(query).includes('mfa_factors')
        ? Promise.resolve([{ has_verified_factor: true }])
        : raw(query);
    const answer = await send(built, 'post', '/drafts', body());
    expect(answer.status).toBe(403);
    expect(answer.text).toContain('STEP_UP');
    expect(drafts(built)).toHaveLength(0);
  });

  it('refuses a draft whose grant ended before the write', async () => {
    const built = school();
    const grants = both(built);
    duringWrite(built, () => built.revoke(grants.draft));
    const answer = await send(built, 'post', '/drafts', body());
    expect(answer.status).toBe(403);
    expect(drafts(built)).toHaveLength(0);
  });

  it('refuses a publication whose grant ended before the write', async () => {
    const built = school();
    const grants = both(built);
    const id = await drafted(built);
    duringWrite(built, () => built.revoke(grants.publish));
    expect((await publish(built, id)).status).toBe(403);
    expect(versions(built)).toHaveLength(0);
  });

  it('refuses the drafter as publisher even with both grants', async () => {
    const built = school();
    both(built);
    built.named(PUBLISH);
    const id = await drafted(built);
    const answer = await publish(built, id, PERSON);
    expect(answer.status).toBe(403);
    expect(versions(built)).toHaveLength(0);
  });

  it('refuses a named approver who holds no publish grant', async () => {
    const built = school();
    built.named(DRAFT);
    const id = await drafted(built);
    expect((await publish(built, id)).status).toBe(403);
    expect(versions(built)).toHaveLength(0);
  });

  it('publishes only the newest draft of a programme', async () => {
    const built = school();
    both(built);
    const first = await drafted(built);
    const programme_id = drafts(built)[0].programme_id as string;
    drafts(built)[0].created_at = new Date('2020-01-01T00:00:00Z');
    // A second draft of the same, still unpublished, programme.
    drafts(built).push({
      ...drafts(built)[0],
      id: '70000000-0000-4000-8000-000000000009',
      programme_id,
      created_at: new Date(),
      intent_id: 'other',
    });
    const answer = await publish(built, first);
    expect(answer.status).toBe(409);
    expect(versions(built)).toHaveLength(0);
  });

  it('does not answer a stored draft after the grant ended', async () => {
    const built = school();
    const grants = both(built);
    await drafted(built);
    built.revoke(grants.draft);
    expect((await send(built, 'post', '/drafts', body())).status).toBe(403);
  });
});
