import { Server } from 'node:http';
/**
 * Feature 77 FR-029 / FR-031 test world: the in-memory client of the named
 * grant specs, with two school members who are stored approvers. Policies are
 * drafted, published and withdrawn through the real HTTP routes.
 */
import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  PERSON,
  SCHOOL,
  table,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { values } from './examination-policies/policy-test.spec-helper';
import type { PolicyFamily } from './examination-policies/policy-values.helper';
import { UniversityModule } from './university.module';

export const SECOND = '30000000-0000-4000-8000-000000000003';
export const PROGRAMME = '30000000-0000-4000-8000-000000000077';
const ROOT = '/university/governance/research-policies';

/** The validation the deployed application applies, dates included. */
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

/** Only the date is faked: the HTTP server needs the real timers. */
export function atDay(day: string) {
  jest
    .useFakeTimers({
      doNotFake: [
        'hrtime',
        'nextTick',
        'performance',
        'queueMicrotask',
        'setImmediate',
        'clearImmediate',
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
      ],
    })
    .setSystemTime(new Date(`${day}T00:00:00Z`));
}

/** `operations: { equals }` of the nomination read, which the fake lacks. */
function withListEquals(access: ReturnType<typeof table>) {
  const { findMany } = access;
  access.findMany = (query?: { where?: Row }) => {
    const wanted = (query?.where?.operations as { equals?: string[] })?.equals;
    if (!wanted) return findMany(query);
    const where = { ...query?.where, operations: { has: wanted[0] } };
    return findMany({ ...query, where });
  };
}

/** Both people hold a school role and are named approver of each family. */
export function approverWorld(families: string[]): GrantWorld {
  const built = grantWorld();
  // Prisma passes a tagged template as its string parts, `Prisma.sql` as an object.
  built.db.$queryRaw = (query: string[] | { strings?: string[] }) => {
    const parts = Array.isArray(query) ? query : (query.strings ?? []);
    const sql = parts.join('');
    // No duty-conflict rule is published in this world (feature 82 FR-017).
    if (sql.includes('access_duty_')) return Promise.resolve([]);
    // The provider's proof of this session's second factor.
    if (sql.includes('mfa_factors'))
      return Promise.resolve([
        {
          factor_id: 'factor',
          elevated_at: new Date(),
          principal_epoch: 0,
          has_verified_factor: true,
        },
      ]);
    return Promise.resolve(
      sql.includes('clock_timestamp')
        ? [{ epoch_ms: Date.now(), isolation: 'read committed' }]
        : [{ id: PROGRAMME }],
    );
  };
  withListEquals(built.db.access_grants as ReturnType<typeof table>);
  const events = built.db.research_policy_events as ReturnType<typeof table>;
  // The ledger is read newest first, which the fake does not order by.
  const { findFirst, findMany } = events;
  events.findMany = async (query) => {
    if (!query?.orderBy) return findMany(query);
    const rows = await findMany({ where: query.where, take: 100 });
    return [...rows]
      .sort((a, b) => Number(b.revision) - Number(a.revision))
      .slice(0, query.take);
  };
  events.findFirst = async (query) => {
    if (!query?.orderBy) return findFirst(query);
    const hit = await events.findMany({ where: query.where, take: 100 });
    return (
      [...hit].sort((a, b) => Number(b.revision) - Number(a.revision))[0] ??
      null
    );
  };
  built.rows('profiles').push({
    id: SECOND,
    tenant_id: TENANT,
    status: 'active',
    archived_at: null,
  });
  built.grant({
    principal_id: SECOND,
    role: 'teacher',
    operations: ['school.member'],
  });
  for (const person of [PERSON, SECOND]) {
    built.rows('session_reauth_proofs').push({
      tenant_id: TENANT,
      user_id: person,
      session_id: 'session-1',
      get authenticated_at() {
        return new Date();
      },
      method: 'password',
    });
    for (const family of families)
      built.named(`school.named_approver.${family}`, { principal_id: person });
  }
  return built;
}

export async function post(
  built: GrantWorld,
  path: string,
  sent: object,
  sub: string,
) {
  const app = await moduleOver(built, [UniversityModule, Validation], {
    sub,
    sessionId: 'session-1',
  });
  try {
    const server: unknown = app.getHttpServer();
    if (!(server instanceof Server)) throw new Error('HTTP server required');
    const answer = await request(server).post(`${ROOT}/${path}`).send(sent);
    if (answer.status !== 200)
      throw new Error(`${path}: ${answer.status} ${answer.text}`);
    return answer.body as { id: string };
  } finally {
    await app.close();
  }
}

let intent = 0;
export const sent = (from: string, to?: string) => ({
  organization_id: SCHOOL,
  programme_id: PROGRAMME,
  intent_id: `60000000-0000-4000-8000-${String(++intent).padStart(12, '0')}`,
  reason: 'institution review',
  evidence: [{ reference: 'minutes-1', provenance: 'institution committee' }],
  valid_from: `${from}T00:00:00Z`,
  ...(to ? { valid_to: `${to}T00:00:00Z` } : {}),
});

/** PERSON drafts, SECOND publishes; both by their stored grants. */
export async function publish(
  built: GrantWorld,
  family: PolicyFamily,
  from: string,
  options: { to?: string; head?: string; policy?: object } = {},
) {
  built.named('university.research_policy.draft');
  built.named('university.research_policy.publish', { principal_id: SECOND });
  const window = () => ({
    ...sent(from, options.to),
    ...(options.head ? { expected_head_id: options.head } : {}),
  });
  const draft = await post(
    built,
    `${family}/drafts`,
    { ...window(), values: options.policy ?? values[family] },
    PERSON,
  );
  return post(
    built,
    `${family}/publications`,
    { ...window(), draft_id: draft.id },
    SECOND,
  );
}

/** A second person ends the publication `head`. */
export function withdraw(
  built: GrantWorld,
  family: PolicyFamily,
  head: string,
  from: string,
) {
  built.named('university.research_policy.publish');
  return post(
    built,
    `${family}/withdrawals`,
    { ...sent(from), expected_head_id: head },
    PERSON,
  );
}
