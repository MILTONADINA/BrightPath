import { Prisma } from '@prisma/client';
import {
  actor,
  ACTOR,
  dto,
  KINDS,
  MANDATE,
  nominationFor,
  POLICY,
  prepare,
  RECIPIENT,
  SCHOOL,
  TENANT,
  uid,
  world,
} from './conduct-authority-db.spec-helper';
import {
  loadPrincipalGrants,
  decidePartitions,
} from './conduct-purpose-access.helper';
import { ConductAllegationReadService } from './conduct-allegation-read.service';
import { replayConductCeremony } from './conduct-authority-ceremony.helper';
import { asTx } from '../../common/testing/prisma-double.spec-helper';

const NOW = new Date('2026-12-22T08:00:00Z');
beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(NOW);
});
afterEach(() => jest.useRealTimers());
const effects = (db: ReturnType<typeof world>['db']) => [
  db.rows('conduct_authority_events').length,
  db.rows('audit_logs').length,
  db.rows('conduct_purpose_withdrawals').length,
];

/** The nomination row the request pins. */
const mandate = (w: ReturnType<typeof prepare>) => {
  const row = w.db
    .rows('access_grants')
    .find((r) => r.id === w.input.authority_grant_id);
  if (!row) throw new Error('nomination not seeded');
  return row;
};

describe.each(KINDS)('school-named %s ceremony', (kind) => {
  it('commits one event and one audit with the exact granted operation; replay is effect-free', async () => {
    const w = prepare(kind);
    const first = await w.run();
    expect(first).toEqual({
      id: expect.any(String),
      version:
        kind.endsWith('appoint') ||
        kind.endsWith('issue') ||
        kind.endsWith('withdraw')
          ? 1
          : 2,
    });
    expect(await w.run()).toEqual(first);
    expect(effects(w.db)).toEqual([1, 1, kind.endsWith('withdraw') ? 1 : 0]);
    expect(w.db.rows('conduct_authority_events')[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      kind,
      actor_id: ACTOR,
      policy_version_id: POLICY,
      authority_grant_id: nominationFor(kind),
    });
    expect(w.db.rows('audit_logs')[0]).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
      action: `conduct.${kind}`,
      resource_id: first.id,
      user_id: ACTOR,
    });
  });
  it('refuses without a named grant; administrator/group/platform labels provide nothing', async () => {
    const w = prepare(kind);
    w.db.tables.access_grants = [];
    w.db.seed('user_roles', {
      user_id: ACTOR,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      role: 'admin',
    });
    await expect(w.run()).rejects.toMatchObject({
      status: 403,
      response: { code: 'APPROVER_NOT_NAMED_YET' },
    });
    expect(effects(w.db)).toEqual([0, 0, 0]);
  });
  it('refuses an approver mandate at another school', async () => {
    const w = prepare(kind);
    mandate(w).organization_id = uid(99);
    await expect(w.run()).rejects.toMatchObject({ status: 403 });
    expect(effects(w.db)).toEqual([0, 0, 0]);
  });
  it('refuses a foreign tenant grant and an unresolvable school', async () => {
    const w = prepare(kind);
    mandate(w).tenant_id = uid(99);
    await expect(w.run()).rejects.toMatchObject({ status: 403 });
    w.db.tables.organizations = [];
    await expect(w.run()).rejects.toThrow('Not found');
    expect(effects(w.db)).toEqual([0, 0, 0]);
  });
  it('NO_SELF: refuses self-directed access even with the exact named grant', async () => {
    const w = prepare(kind);
    w.setSubject(ACTOR);
    await expect(w.run()).rejects.toMatchObject({ status: 403 });
    expect(effects(w.db)).toEqual([0, 0, 0]);
  });
  it('VERSION: refuses a stale resource precondition', async () => {
    const w = prepare(kind);
    await expect(
      w.run(actor, { ...w.input, expected_version: 9 }),
    ).rejects.toMatchObject({ status: 409 });
    expect(effects(w.db)).toEqual([0, 0, 0]);
  });
  it('refuses a stale approver version, revoked mandate and a reused intent body', async () => {
    const w = prepare(kind);
    await expect(
      w.run(actor, { ...w.input, expected_authority_version: 2 }),
    ).rejects.toMatchObject({ status: 409 });
    await w.run();
    await expect(
      w.run(actor, { ...w.input, reason_code: 'different' }),
    ).rejects.toMatchObject({ status: 409 });
    w.db.seed('access_grant_revocations', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: nominationFor(kind),
    });
    await expect(w.run()).rejects.toMatchObject({ status: 403 });
    expect(w.db.rows('conduct_authority_events')).toHaveLength(1);
  });
  it('rolls back the business change when audit or event storage fails', async () => {
    const w = prepare(kind);
    const grants = structuredClone(w.db.rows('conduct_purpose_grants'));
    const assignments = structuredClone(
      w.db.rows('conduct_safety_assignments'),
    );
    for (const failure of ['failAudit', 'failEvent'] as const) {
      w.db[failure] = true;
      await expect(w.run()).rejects.toThrow('unavailable');
      expect(w.db.rows('conduct_purpose_grants')).toEqual(grants);
      expect(w.db.rows('conduct_safety_assignments')).toEqual(assignments);
      expect(effects(w.db)).toEqual([0, 0, 0]);
      w.db[failure] = false;
    }
  });
});

it.each([
  ['expired', { effective_to: NOW }],
  ['future', { effective_from: new Date('2027-01-01T00:00:00Z') }],
  ['role-derived', { role: 'school_administrator' }],
  ['tenant-wide', { scope_kind: 'TENANT', organization_id: null }],
  ['self-named issuer', { granted_by: ACTOR }],
  [
    "another family's",
    { operations: ['school.named_approver.conduct.safety_appointments'] },
  ],
  ['operation missing', { operations: [] }],
  [
    'pre-nomination conduct.* operation',
    {
      operations: ['conduct.purpose.issue'],
      purposes: [`conduct:${POLICY}:witness`],
    },
  ],
  ['delegable', { delegable: true }],
  ['ended', { status: 'REVOKED' }],
  ['MFA required', { mfa_condition: 'REQUIRED' }],
])('rejects %s mandates, without a role fallback', async (_label, changes) => {
  const w = prepare('purpose.issue');
  Object.assign(mandate(w), changes);
  await expect(w.run()).rejects.toMatchObject({ status: 403 });
  expect(effects(w.db)).toEqual([0, 0, 0]);
});

it('rejects a nomination row carrying an unknown MFA condition', async () => {
  const w = prepare('purpose.issue');
  mandate(w).mfa_condition = 'unknown';
  await expect(w.run()).rejects.toMatchObject({
    status: 409,
    response: { code: 'APPROVER_GRANT_INVALID' },
  });
  expect(effects(w.db)).toEqual([0, 0, 0]);
});

it('reads a required second factor in the writing transaction and refuses impersonation', async () => {
  const w = prepare('purpose.issue');
  w.db.rows('access_grants')[0].mfa_condition = 'REQUIRED';
  const who = { ...actor, mfaVerified: true, sessionId: uid(55) };
  // The request's own snapshot is not proof.
  await expect(w.run(who)).rejects.toMatchObject({
    status: 403,
    response: { code: 'SECURITY.STEP_UP.REQUIRED' },
  });
  w.db.elevated = true;
  await expect(w.run(who)).resolves.toHaveProperty('version', 1);
  await expect(w.run({ ...who, impersonated: true })).rejects.toMatchObject({
    status: 403,
  });
});

it('reinstatement checks the new current signed-policy mandate and the active recipient again', async () => {
  const w = prepare('safety.reinstate');
  w.db.rows('conduct_policy_versions')[0].id = uid(88);
  await expect(w.run()).rejects.toMatchObject({ status: 403 });
  w.db.tables.conduct_policy_versions = [];
  await expect(w.run()).rejects.toMatchObject({ status: 403 });
  w.db.seed('conduct_policy_versions', {
    id: POLICY,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    effective_from: new Date(0),
    effective_until: null,
  });
  w.db.tables.public_users = [];
  await expect(w.run()).rejects.toMatchObject({ status: 404 });
});

it('safety and retention appointing capabilities never substitute for one another', async () => {
  const w = prepare('retention.appoint');
  await expect(
    w.run(actor, {
      ...w.input,
      authority_grant_id: nominationFor('safety.appoint'),
    }),
  ).rejects.toMatchObject({
    status: 403,
    response: { code: 'CONDUCT.AUTHORITY.DENIED' },
  });
  mandate(w).status = 'REVOKED';
  await expect(w.run()).rejects.toMatchObject({
    status: 403,
    response: { code: 'APPROVER_NOT_NAMED_YET' },
  });
  expect(effects(w.db)).toEqual([0, 0, 0]);
});

it('withdrawal never mutates an old grant; renewal is new and cannot revive the old row or fork a lineage', async () => {
  const w = prepare('purpose.withdraw');
  const old = structuredClone(w.db.rows('conduct_purpose_grants')[0]);
  await w.run();
  await expect(
    w.run(actor, { ...w.input, intent_id: uid(400) }),
  ).rejects.toMatchObject({ status: 409 });
  const renewed = await w.purposes.renew(actor, uid(20), {
    ...dto(2),
    expected_version: 1,
    expires_at: '2027-01-01T00:00:00Z',
  });
  expect(renewed.id).not.toBe(uid(20));
  expect(renewed.version).toBe(2);
  expect(w.db.rows('conduct_purpose_grants')[0]).toEqual(old);
  expect(w.db.rows('conduct_purpose_grants')[1]).toMatchObject({
    renewed_from_id: uid(20),
    policy_version_id: POLICY,
  });
  await expect(
    w.purposes.renew(actor, uid(20), {
      ...dto(3),
      expected_version: 1,
      expires_at: '2027-02-01T00:00:00Z',
    }),
  ).rejects.toMatchObject({ status: 409 });
});

it('WITHDRAWAL_FILTER: the very next protected read withholds only the withdrawn grant, before pagination', async () => {
  const w = world();
  w.db.seed('user_roles', {
    tenant_id: TENANT,
    user_id: RECIPIENT,
    organization_id: SCHOOL,
    role: 'teacher',
  });
  const student = uid(70),
    allegation = uid(71);
  w.db.seed('students', {
    id: student,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    deleted_at: null,
  });
  w.db.seed('conduct_allegations', {
    id: allegation,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    student_id: student,
    learner_status: 'allegation',
    narrative: 'protected narrative',
    reporter_user_id: uid(72),
  });
  const reader = new ConductAllegationReadService(w.db.client());
  const issued = await w.purposes.issue(actor, {
    ...dto(),
    principal_id: RECIPIENT,
    partition: 'allegation',
    expires_at: '2027-01-01T00:00:00Z',
  });
  const independent = await w.purposes.issue(actor, {
    ...dto(2),
    principal_id: RECIPIENT,
    partition: 'witness',
    expires_at: '2027-01-01T00:00:00Z',
  });
  expect(
    (await reader.readAllegation(TENANT, RECIPIENT, allegation)).view.narrative,
  ).toBe('protected narrative');
  await w.purposes.withdraw(actor, issued.id, {
    ...dto(3),
    expected_version: 1,
  });
  const next = await reader.readAllegation(TENANT, RECIPIENT, allegation);
  expect(next.view).not.toHaveProperty('narrative');
  expect(next.granted_partitions).toEqual(['witness']);
  const grants = await loadPrincipalGrants(
    w.db.client(),
    TENANT,
    RECIPIENT,
    SCHOOL,
    NOW,
  );
  expect(
    decidePartitions(grants, RECIPIENT, TENANT, SCHOOL, NOW).granted,
  ).toEqual(['witness']);
  expect(w.db.rows('conduct_purpose_grants').map((g) => g.id)).toContain(
    independent.id,
  );
  // Newer dead history cannot consume the 100-live-row budget.
  for (let i = 0; i < 110; i++) {
    const dead = w.db.seed('conduct_purpose_grants', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      principal_id: RECIPIENT,
      partition: 'allegation',
      expires_at: null,
      created_at: new Date(NOW.getTime() + i + 1),
    });
    w.db.seed('conduct_purpose_withdrawals', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: dead.id,
    });
    w.db.seed('conduct_purpose_grants', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      principal_id: RECIPIENT,
      partition: 'outcome',
      expires_at: new Date(NOW.getTime() - 1),
      created_at: new Date(NOW.getTime() + i + 1),
    });
  }
  expect(
    (
      await loadPrincipalGrants(w.db.client(), TENANT, RECIPIENT, [SCHOOL], NOW)
    ).map((g) => g.partition),
  ).toEqual(['witness']);
});

it('racing revoke/reinstate preserve a single projection and both committed events, with a stale loser refused', async () => {
  const w = prepare('safety.revoke');
  const [revoked, reinstated] = await Promise.all([
    w.run(),
    w.assignments.reinstate(actor, uid(20), {
      ...w.input,
      intent_id: uid(102),
      expected_version: 2,
    }),
  ]);
  expect([revoked.version, reinstated.version]).toEqual([2, 3]);
  expect(w.db.rows('conduct_safety_assignments')[0]).toMatchObject({
    version: 3,
    revoked_at: null,
  });
  expect(w.db.rows('conduct_authority_events').map((e) => e.kind)).toEqual([
    'safety.revoke',
    'safety.reinstate',
  ]);
  await expect(
    w.assignments.revoke(actor, uid(20), {
      ...w.input,
      intent_id: uid(103),
      expected_version: 2,
    }),
  ).rejects.toMatchObject({ status: 409 });
  expect(effects(w.db)).toEqual([2, 2, 0]);
});

it('two same-version revocations yield one event; stale reinstatement cannot clear its revocation', async () => {
  const w = prepare('safety.revoke');
  const results = await Promise.allSettled([
    w.run(),
    w.run(actor, { ...w.input, intent_id: uid(300) }),
  ]);
  expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected']);
  await expect(
    w.assignments.reinstate(actor, uid(20), {
      ...w.input,
      intent_id: uid(103),
      expected_version: 1,
    }),
  ).rejects.toMatchObject({ status: 409 });
  expect(w.db.rows('conduct_safety_assignments')[0]).toMatchObject({
    version: 2,
    revoked_at: NOW,
  });
  expect(effects(w.db)).toEqual([1, 1, 0]);
});

it('refuses missing targets, unknown assignment capabilities and duplicate appointment tuples', async () => {
  const w = prepare('safety.revoke');
  w.setId(uid(99));
  await expect(w.run()).rejects.toMatchObject({ status: 404 });
  w.setId(uid(20));
  w.db.rows('conduct_safety_assignments')[0].capability = 'unknown';
  await expect(w.run()).rejects.toMatchObject({ status: 409 });
  const p = prepare('purpose.renew');
  p.setId(uid(99));
  await expect(p.run()).rejects.toMatchObject({ status: 404 });
  const a = prepare('safety.appoint');
  await a.run();
  await expect(
    a.run(actor, { ...a.input, intent_id: uid(88) }),
  ).rejects.toMatchObject({ status: 409 });
});

it('refuses invalid expiry and propagates storage errors, translating only a unique race', async () => {
  const w = world();
  for (const expires_at of ['invalid', NOW.toISOString()])
    await expect(
      w.purposes.issue(actor, {
        ...dto(),
        principal_id: RECIPIENT,
        partition: 'witness',
        expires_at,
      }),
    ).rejects.toMatchObject({ status: 422 });
  const seed = jest.spyOn(w.db, 'seed');
  seed.mockImplementation(() => {
    throw new Prisma.PrismaClientKnownRequestError('duplicate grant', {
      code: 'P2002',
      clientVersion: 'test',
    });
  });
  await expect(
    w.purposes.issue(actor, {
      ...dto(),
      principal_id: RECIPIENT,
      partition: 'witness',
      expires_at: '2027-01-01T00:00:00Z',
    }),
  ).rejects.toMatchObject({ status: 409 });
  seed.mockRestore();
});

it('withdrawing one grant preserves an independently valid grant for the SAME purpose', async () => {
  const w = world();
  const issue = (n: number) =>
    w.purposes.issue(actor, {
      ...dto(n),
      principal_id: RECIPIENT,
      partition: 'witness',
      expires_at: '2027-01-01T00:00:00Z',
    });
  const first = await issue(1);
  const second = await issue(2);
  await w.purposes.withdraw(actor, first.id, {
    ...dto(3),
    expected_version: 1,
  });
  const remaining = await loadPrincipalGrants(
    w.db.client(),
    TENANT,
    RECIPIENT,
    SCHOOL,
    NOW,
  );
  expect(remaining).toHaveLength(1);
  expect(
    decidePartitions(remaining, RECIPIENT, TENANT, SCHOOL, NOW).granted,
  ).toEqual(['witness']);
  await w.purposes.withdraw(actor, second.id, {
    ...dto(4),
    expected_version: 1,
  });
  expect(
    await loadPrincipalGrants(w.db.client(), TENANT, RECIPIENT, SCHOOL, NOW),
  ).toEqual([]);
});

it('locks the school, the person and the exact scoped mandate before evaluating current authority', async () => {
  const w = prepare('purpose.issue');
  await w.run();
  expect(w.db.sqlCalls).toHaveLength(3);
  expect(w.db.sqlCalls[0].sql).toContain('pg_advisory_xact_lock');
  expect(w.db.sqlCalls[0].values).toEqual([
    `access-role-grants:${TENANT}:${SCHOOL}`,
  ]);
  expect(w.db.sqlCalls[1].values).toEqual([`access-duty:${TENANT}:${ACTOR}`]);
  expect(w.db.sqlCalls[2].sql).toMatch(
    /WHERE id = .*tenant_id = .*organization_id = .*FOR UPDATE/s,
  );
  expect(w.db.sqlCalls[2].values).toEqual([MANDATE, TENANT, SCHOOL]);
});

it('fails closed on an impossible malformed receipt rather than inventing an id', async () => {
  const w = world();
  w.db.seed('conduct_authority_events', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    intent_id: dto().intent_id,
    purpose_grant_id: null,
    assignment_id: null,
    request_digest: 'test-digest',
    to_version: 1,
  });
  await expect(
    replayConductCeremony(asTx(w.db.client()), actor, dto(), 'test-digest'),
  ).rejects.toThrow('Invalid conduct ceremony receipt');
});
