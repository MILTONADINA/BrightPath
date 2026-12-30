import { Pool, type PoolClient } from 'pg';
import { SignupTestDatabase } from './signup-database.spec-helper';
import { fixture, uuid } from './signup-fixture.spec-helper';
import { SignupTrialService } from './signup-trial.service';
import { SignupPostgresDatabase } from './signup-postgres.helper';

jest.setTimeout(60000);
const database = new SignupTestDatabase();
let f: Awaited<ReturnType<typeof fixture>>;
beforeAll(async () => {
  await database.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE public.tenants (id uuid PRIMARY KEY);
    CREATE TABLE public.schools (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants);`);
});
beforeEach(async () => {
  f = await fixture(database);
});
afterAll(async () => {
  await database.close();
});

it('trial eligibility is idempotent, persisted and takes its SMS allowance from the pinned policy', async () => {
  const id = await f.ready();
  const requestId = uuid();
  const claim = await f.claim(id, requestId);
  expect(claim.sms_allowance).toBe(3);
  expect(claim.policy_version).toBe('practice-1');
  expect(await f.claim(id, requestId)).toEqual(claim);
  await expect(f.claim(id)).rejects.toThrow(
    'SIGNUP_SECOND_TRIAL_DECISION_REQUIRED',
  );
  const audit = await database.query(
    "SELECT action FROM public.signup_safeguard_audit WHERE action='signup.trial_reserved'",
  );
  expect(audit.rows).toHaveLength(1);
});
it('trial replay still returns its receipt after signup completion, without allowing a new claim', async () => {
  const id = await f.ready();
  const requestId = uuid();
  const claim = await f.claim(id, requestId);
  await database.query(
    "UPDATE public.signup_safeguard_registrations SET step='complete' WHERE id=$1",
    [id],
  );
  expect(await f.claim(id, requestId)).toEqual(claim);
  await expect(f.claim(id)).rejects.toThrow('SIGNUP_CONTINUATION_INVALID');
});
it('trial requires a nonempty canonical school identity', async () => {
  const id = await f.ready();
  f.identities.schoolBinding.mockResolvedValue({
    tenantId: f.tenant,
    schoolId: f.school,
    schoolIdentity: ' ',
  });
  await expect(f.claim(id)).rejects.toThrow('SIGNUP_SCHOOL_BINDING_CONFLICT');
});
it('second trial requires an operator-authorized, actor/reason audited, exact-scope decision used once', async () => {
  const id = await f.ready();
  await f.claim(id);
  const decisionId = uuid();
  const actorId = uuid();
  await f.trials.allowSecondTrial({
    id: decisionId,
    registrationId: id,
    actorId,
    reason: 'Practice exception review',
  });
  expect(f.operators.authorize).toHaveBeenCalledWith({
    actorId,
    reason: 'Practice exception review',
    schoolDigest: f.identities.digest('school', 'registered-school-1'),
    mailboxDigest: f.identities.digest('mailbox', f.mailbox),
  });
  expect((await f.claim(id, uuid(), decisionId)).sms_allowance).toBe(3);
  await expect(f.claim(id, uuid(), decisionId)).rejects.toThrow(
    'SIGNUP_SECOND_TRIAL_DECISION_REQUIRED',
  );
  const audit = await database.query<{
    details: { actorId: string; reason: string };
  }>(
    "SELECT details FROM public.signup_safeguard_audit WHERE action='signup.second_trial_authorized'",
  );
  expect(audit.rows[0].details).toMatchObject({
    actorId,
    reason: 'Practice exception review',
  });
});
it('a different mailbox cannot get a second trial for the same canonical school identity', async () => {
  const first = await f.ready();
  await f.claim(first);
  const second = await f.register('other@school.example');
  f.identities.verifiedOwner.mockResolvedValue({
    subjectId: uuid(),
    mailboxDigest: f.identities.digest('mailbox', 'other@school.example'),
  });
  await f.progress.confirm(second.id);
  await f.progress.attachSchool(second.id);
  await expect(f.claim(second.id)).rejects.toThrow(
    'SIGNUP_SECOND_TRIAL_DECISION_REQUIRED',
  );
});
it('a verified mailbox cannot get another trial by creating a different school', async () => {
  const first = await f.ready();
  await f.claim(first);
  await database.query(
    "UPDATE public.signup_safeguard_registrations SET step='complete' WHERE id=$1",
    [first],
  );
  const second = await f.register();
  f.identities.schoolBinding.mockResolvedValue({
    tenantId: f.tenant,
    schoolId: f.school,
    schoolIdentity: 'registered-school-2',
  });
  await f.progress.confirm(second.id);
  await f.progress.attachSchool(second.id);
  await expect(f.claim(second.id)).rejects.toThrow(
    'SIGNUP_SECOND_TRIAL_DECISION_REQUIRED',
  );
});
it('operator denial, blank reason and unconfirmed/unbound school cannot authorize eligibility', async () => {
  const row = await f.register();
  await expect(f.claim(row.id)).rejects.toThrow('SIGNUP_TRIAL_SCHOOL_REQUIRED');
  await expect(
    f.trials.allowSecondTrial({
      id: uuid(),
      registrationId: row.id,
      actorId: uuid(),
      reason: ' ',
    }),
  ).rejects.toThrow('SIGNUP_OPERATOR_REASON_REQUIRED');
  await f.progress.confirm(row.id);
  await f.progress.attachSchool(row.id);
  f.operators.authorize.mockRejectedValue(new Error('operator-proof-denied'));
  await expect(
    f.trials.allowSecondTrial({
      id: uuid(),
      registrationId: row.id,
      actorId: uuid(),
      reason: 'Practice review',
    }),
  ).rejects.toThrow('operator-proof-denied');
  expect(
    (
      await database.query(
        'SELECT id FROM public.signup_safeguard_trial_decisions',
      )
    ).rows,
  ).toHaveLength(0);
});
it('trial proof must still match the bound school and request replays cannot select another registration', async () => {
  const first = await f.ready();
  const requestId = uuid();
  await f.claim(first, requestId);
  const second = await f.register('second@school.example');
  f.identities.verifiedOwner.mockResolvedValue({
    subjectId: uuid(),
    mailboxDigest: f.identities.digest('mailbox', 'second@school.example'),
  });
  await f.progress.confirm(second.id);
  await f.progress.attachSchool(second.id);
  await expect(f.claim(second.id, requestId)).rejects.toThrow(
    'SIGNUP_TRIAL_REPLAY_CONFLICT',
  );
  f.identities.schoolBinding.mockResolvedValue({
    tenantId: uuid(),
    schoolId: uuid(),
    schoolIdentity: 'other-school',
  });
  await expect(f.claim(second.id)).rejects.toThrow(
    'SIGNUP_SCHOOL_BINDING_CONFLICT',
  );
});
it('eligibility and school opening can share a transaction: failure rolls back claim and audit', async () => {
  const id = await f.ready();
  await expect(
    database.transaction(async (sql) => {
      await f.trials.claimInTransaction(sql, {
        id: uuid(),
        registrationId: id,
      });
      throw new Error('school-open-failed');
    }),
  ).rejects.toThrow('school-open-failed');
  expect(
    (
      await database.query(
        'SELECT id FROM public.signup_safeguard_trial_claims',
      )
    ).rows,
  ).toHaveLength(0);
  expect((await f.claim(id)).sms_allowance).toBe(3);
});
it('database independently refuses repeated school/mailbox trial claims without a recorded decision', async () => {
  const claim = await f.claim(await f.ready());
  await expect(
    database.query(
      `INSERT INTO public.signup_safeguard_trial_claims
    (id,registration_id,tenant_id,school_id,school_digest,mailbox_digest,policy_version,sms_allowance)
    SELECT $1,registration_id,tenant_id,school_id,school_digest,mailbox_digest,policy_version,sms_allowance
    FROM public.signup_safeguard_trial_claims WHERE id=$2`,
      [uuid(), claim.id],
    ),
  ).rejects.toThrow('SIGNUP_SECOND_TRIAL_DECISION_REQUIRED');
});
it('SMS allowance is atomic, replay-safe, finite, and cannot be enlarged by a changed request', async () => {
  const claim = await f.claim(await f.ready());
  const id = uuid();
  const scope = { tenantId: f.tenant, schoolId: f.school };
  expect(
    await f.trials.spendSms({ ...scope, id, claimId: claim.id, count: 2 }),
  ).toBe(true);
  expect(
    await f.trials.spendSms({ ...scope, id, claimId: claim.id, count: 2 }),
  ).toBe(true);
  await expect(
    f.trials.spendSms({ ...scope, id, claimId: claim.id, count: 1 }),
  ).rejects.toThrow('SIGNUP_SMS_REPLAY_CONFLICT');
  expect(
    await f.trials.spendSms({
      ...scope,
      id: uuid(),
      claimId: claim.id,
      count: 2,
    }),
  ).toBe(false);
  const results = await Promise.all(
    [1, 2, 3].map(() =>
      f.trials.spendSms({ ...scope, id: uuid(), claimId: claim.id, count: 1 }),
    ),
  );
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(
    await f.trials.spendSms({
      ...scope,
      id: uuid(),
      claimId: uuid(),
      count: 1,
    }),
  ).toBe(false);
  await expect(
    f.trials.spendSms({ ...scope, id: uuid(), claimId: claim.id, count: 0 }),
  ).rejects.toThrow('SIGNUP_SMS_COUNT_INVALID');
});
it('SMS scope rejects a foreign tenant/school on both replay and first spend, and the FK independently binds the ledger', async () => {
  const claim = await f.claim(await f.ready());
  const id = uuid();
  const scope = { tenantId: f.tenant, schoolId: f.school };
  expect(
    await f.trials.spendSms({ ...scope, id, claimId: claim.id, count: 1 }),
  ).toBe(true);
  for (const stranger of [
    { ...scope, tenantId: uuid() },
    { ...scope, schoolId: uuid() },
  ]) {
    expect(
      await f.trials.spendSms({ ...stranger, id, claimId: claim.id, count: 1 }),
    ).toBe(false);
    expect(
      await f.trials.spendSms({
        ...stranger,
        id: uuid(),
        claimId: claim.id,
        count: 1,
      }),
    ).toBe(false);
  }
  await expect(
    database.query(
      'INSERT INTO public.signup_safeguard_sms_spends (id,claim_id,amount,tenant_id,school_id) VALUES ($1,$2,1,$3,$4)',
      [uuid(), claim.id, uuid(), f.school],
    ),
  ).rejects.toThrow('signup_sms_claim_scope');
});
it('all trial methods refuse release-restricted use', async () => {
  const service = new SignupTrialService(database, f.identities, f.operators, {
    practice: true,
    releaseRestricted: true,
  });
  await expect(
    service.allowSecondTrial({
      id: uuid(),
      registrationId: uuid(),
      actorId: uuid(),
      reason: 'review',
    }),
  ).rejects.toThrow('SIGNUP_SAFEGUARDS_PRACTICE_ONLY');
  await expect(
    database.transaction((sql) =>
      service.claimInTransaction(sql, { id: uuid(), registrationId: uuid() }),
    ),
  ).rejects.toThrow('SIGNUP_SAFEGUARDS_PRACTICE_ONLY');
  await expect(
    service.spendSms({
      id: uuid(),
      claimId: uuid(),
      count: 1,
      tenantId: f.tenant,
      schoolId: f.school,
    }),
  ).rejects.toThrow('SIGNUP_SAFEGUARDS_PRACTICE_ONLY');
});
it('Postgres adapter commits and releases on success, rolls back and releases on failure', async () => {
  const pool = new Pool();
  const client = {
    query: jest.fn(async () => ({ rows: [] })),
    release: jest.fn(),
  } as PoolClient;
  jest.spyOn(pool, 'connect').mockResolvedValue(client);
  const store = new SignupPostgresDatabase(pool);
  expect(await store.transaction(async () => 'applied')).toBe('applied');
  expect(client.query.mock.calls.map((call) => call[0])).toEqual([
    'BEGIN',
    'COMMIT',
  ]);
  client.query.mockClear();
  await expect(
    store.transaction(() => {
      throw new Error('write-failed');
    }),
  ).rejects.toThrow('write-failed');
  expect(client.query.mock.calls.map((call) => call[0])).toEqual([
    'BEGIN',
    'ROLLBACK',
  ]);
  expect(client.release).toHaveBeenCalledTimes(2);
  await pool.end();
});
it('every safeguard table denies browser roles and enables RLS', async () => {
  const tables = await database.query<{ relrowsecurity: boolean }>(
    "SELECT relrowsecurity FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind='r' AND starts_with(relname, 'signup_safeguard_')",
  );
  expect(tables.rows).toHaveLength(9);
  expect(tables.rows.every((row) => row.relrowsecurity)).toBe(true);
  await database.query('SET ROLE anon');
  try {
    await expect(
      database.query('SELECT * FROM public.signup_safeguard_registrations'),
    ).rejects.toThrow('permission denied');
  } finally {
    await database.query('RESET ROLE');
  }
});
