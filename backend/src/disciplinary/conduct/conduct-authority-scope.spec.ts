/**
 * Feature 60 FR-020: every query and write of the conduct ceremonies carries
 * the tenant and the school. Each case plants a row that differs from the
 * wanted one in that one column only, so dropping the predicate is seen.
 */
import { Logger } from '@nestjs/common';
import {
  actor,
  KINDS,
  POLICY,
  prepare,
  RECIPIENT,
  SCHOOL,
  TENANT,
  uid,
  world,
  type Kind,
} from './conduct-authority-db.spec-helper';

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

const RESOURCE = uid(20);
type Row = Record<string, unknown>;
/** The wanted scope with exactly one column of another tenant or school. */
const ELSEWHERE: [string, Row][] = [
  ['another tenant', { tenant_id: uid(99) }],
  ['a sibling school', { organization_id: uid(30) }],
];
const scope = { tenant_id: TENANT, organization_id: SCHOOL };
const only = (...kinds: Kind[]) => kinds;
const TRANSITIONS = only(
  'safety.revoke',
  'safety.reinstate',
  'retention.revoke',
  'retention.reinstate',
);

describe.each(ELSEWHERE)('rows of %s', (_where, other) => {
  it.each(only('purpose.renew', 'purpose.withdraw'))(
    '%s does not read the grant there',
    async (kind) => {
      const w = prepare(kind);
      Object.assign(w.db.rows('conduct_purpose_grants')[0], other);
      await expect(w.run()).rejects.toMatchObject({
        status: 404,
        message: 'Grant not found',
      });
      expect(w.db.rows('conduct_authority_events')).toEqual([]);
    },
  );

  it.each(TRANSITIONS)(
    '%s does not read the assignment there',
    async (kind) => {
      const w = prepare(kind);
      Object.assign(w.db.rows('conduct_safety_assignments')[0], other);
      await expect(w.run()).rejects.toMatchObject({
        status: 404,
        message: 'Assignment not found',
      });
      expect(w.db.rows('conduct_authority_events')).toEqual([]);
    },
  );

  it.each(TRANSITIONS)(
    '%s does not write the assignment there',
    async (kind) => {
      const w = prepare(kind);
      const [real] = w.db.rows('conduct_safety_assignments');
      const twin = w.db.seed('conduct_safety_assignments', {
        ...real,
        ...other,
      });
      const before = structuredClone(twin);
      await expect(w.run()).resolves.toEqual({ id: RESOURCE, version: 2 });
      expect(w.db.rows('conduct_safety_assignments')[1]).toEqual(before);
    },
  );

  it('purpose.renew is not blocked by a successor there', async () => {
    const w = prepare('purpose.renew');
    w.db.seed('conduct_purpose_grants', {
      ...scope,
      ...other,
      renewed_from_id: RESOURCE,
    });
    await expect(w.run()).resolves.toHaveProperty('version', 2);
  });

  it('purpose.withdraw is not blocked by a withdrawal there', async () => {
    const w = prepare('purpose.withdraw');
    w.db.seed('conduct_purpose_withdrawals', {
      ...scope,
      ...other,
      grant_id: RESOURCE,
    });
    await expect(w.run()).resolves.toHaveProperty('version', 1);
  });

  it.each(KINDS)('%s does not take the policy in force there', async (kind) => {
    const w = prepare(kind);
    w.db.seed('conduct_policy_versions', {
      ...scope,
      ...other,
      id: uid(88),
      effective_from: new Date(1),
      effective_until: null,
    });
    await expect(w.run()).resolves.toHaveProperty('version');
    expect(w.db.rows('conduct_authority_events')[0]).toMatchObject({
      policy_version_id: POLICY,
    });
  });

  it.each(KINDS)('%s does not replay an intent used there', async (kind) => {
    const w = prepare(kind);
    w.db.seed('conduct_authority_events', {
      ...scope,
      ...other,
      intent_id: w.input.intent_id,
      request_digest: 'f'.repeat(64),
      purpose_grant_id: uid(77),
      assignment_id: null,
      to_version: 9,
    });
    await expect(w.run()).resolves.toHaveProperty('version');
    expect(w.db.rows('conduct_authority_events')).toHaveLength(2);
  });

  it.each(KINDS)('%s locks the nomination of this scope only', async (kind) => {
    const w = prepare(kind);
    await w.run();
    const lock = w.db.sqlCalls.find((query) =>
      query.sql.includes('FROM public.access_grants'),
    );
    expect(lock?.sql).toMatch(/tenant_id = \?::uuid/);
    expect(lock?.sql).toMatch(/organization_id = \?::uuid/);
    expect(lock?.values).toEqual([w.input.authority_grant_id, TENANT, SCHOOL]);
  });
});

it.each(
  only('purpose.issue', 'purpose.renew', 'safety.appoint', 'retention.appoint'),
)('%s does not admit a recipient of another tenant', async (kind) => {
  const w = prepare(kind);
  const row = w.db.rows('public_users').find((r) => r.id === RECIPIENT);
  Object.assign(row ?? {}, { tenant_id: uid(99) });
  await expect(w.run()).rejects.toMatchObject({
    status: 404,
    message: 'Principal not found',
  });
  expect(w.db.rows('conduct_authority_events')).toEqual([]);
});

it.each(KINDS)(
  '%s does not resolve a school of another tenant',
  async (kind) => {
    const w = prepare(kind);
    w.db.rows('organizations')[0].tenant_id = uid(99);
    await expect(w.run()).rejects.toMatchObject({ status: 404 });
    expect(w.db.rows('conduct_authority_events')).toEqual([]);
  },
);

it('the approver lookup names nobody for a school of another tenant', async () => {
  const w = world();
  w.db.rows('organizations')[0].tenant_id = uid(99);
  await expect(
    w.approver.decision(SCHOOL, 'conduct.purpose_grants', actor.principalId),
  ).resolves.toBe('APPROVER_NOT_NAMED');
});
