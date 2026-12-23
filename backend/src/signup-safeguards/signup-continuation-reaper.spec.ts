import { createCeremonyToken } from '../auth/web-ceremonies/ceremony-digest.helper';
import { SignupTestDatabase } from './signup-database.spec-helper';
import { fixture, uuid } from './signup-fixture.spec-helper';
import { SignupContinuationService } from './signup-continuation.service';
import { SignupReaperService } from './signup-reaper.service';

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

it('existing, missing, complete, expired and undeliverable mailbox requests have the same opaque answer', async () => {
  const row = await f.register();
  expect(await f.issue()).toEqual({ accepted: true });
  expect(await f.issue('absent@school.example')).toEqual({ accepted: true });
  f.delivery.deliver.mockRejectedValue(new Error('transport-off'));
  expect(await f.issue()).toEqual({ accepted: true });
  await database.query(
    "UPDATE public.signup_safeguard_registrations SET step='complete' WHERE id=$1",
    [row.id],
  );
  expect(await f.issue()).toEqual({ accepted: true });
  await database.query(
    "UPDATE public.signup_safeguard_registrations SET step='confirm_email', expires_at=clock_timestamp()-interval '1 second' WHERE id=$1",
    [row.id],
  );
  expect(await f.issue()).toEqual({ accepted: true });
  const audit = await database.query<{ action: string }>(
    "SELECT action FROM public.signup_safeguard_audit WHERE action='signup.delivery_unavailable'",
  );
  expect(audit.rows).toHaveLength(1);
});
it('issuance and audit outages do not turn a known mailbox into a distinguishing error', async () => {
  await f.register();
  const reservationId = await f.reserve(f.mailbox, 'continuation');
  const unavailable = jest
    .spyOn(database, 'transaction')
    .mockRejectedValue(new Error('store-unavailable'));
  try {
    expect(
      await f.continuation.issue({ mailbox: f.mailbox, reservationId }),
    ).toEqual({ accepted: true });
    expect(
      await f.continuation.issue({
        mailbox: 'absent@school.example',
        reservationId,
      }),
    ).toEqual({ accepted: true });
  } finally {
    unavailable.mockRestore();
  }
});
it('a retried issuance, wrong-mailbox reservation and wrong-purpose reservation send nothing extra', async () => {
  await f.register();
  const reservationId = await f.reserve(f.mailbox, 'continuation');
  expect(
    await f.continuation.issue({ mailbox: f.mailbox, reservationId }),
  ).toEqual({ accepted: true });
  expect(
    await f.continuation.issue({ mailbox: f.mailbox, reservationId }),
  ).toEqual({ accepted: true });
  expect(
    await f.continuation.issue({
      mailbox: 'absent@school.example',
      reservationId,
    }),
  ).toEqual({ accepted: true });
  expect(
    await f.continuation.issue({
      mailbox: f.mailbox,
      reservationId: await f.reserve(),
    }),
  ).toEqual({ accepted: true });
  expect(f.delivery.deliver).toHaveBeenCalledTimes(1);
});
it('single use continuation resumes the exact saved step and references after a service restart; it grants no session', async () => {
  const row = await f.register();
  const confirmed = await f.progress.confirm(row.id);
  const checkpoint = {
    quoteRef: 'immutable-quote-1',
    paymentAttemptRef: 'pending-attempt-1',
  };
  const saved = await f.progress.checkpoint({
    id: row.id,
    revision: confirmed.revision,
    step: 'payment_pending',
    checkpoint,
  });
  await f.issue();
  const restart = new SignupContinuationService(
    database,
    f.identities,
    f.delivery,
    { practice: true, releaseRestricted: false },
  );
  expect(await restart.consume(f.delivered[0].continuation)).toEqual({
    registrationId: row.id,
    step: 'payment_pending',
    revision: saved.revision,
    checkpoint,
  });
  await expect(restart.consume(f.delivered[0].continuation)).rejects.toThrow(
    'SIGNUP_CONTINUATION_INVALID',
  );
  expect(
    Object.keys(
      await database.query(
        'SELECT digest FROM public.signup_safeguard_continuations',
      ),
    ).length,
  ).toBeGreaterThan(0);
  const stored = await database.query<{ digest: string }>(
    'SELECT digest FROM public.signup_safeguard_continuations',
  );
  expect(stored.rows[0].digest === f.delivered[0].continuation).toBe(false);
});
it('unconfirmed continuation returns confirm-email, not a verified-owner or business session', async () => {
  const row = await f.register();
  await f.issue();
  const result = await f.continuation.consume(f.delivered[0].continuation);
  expect(result.registrationId).toBe(row.id);
  expect(result.step).toBe('confirm_email');
  expect(Object.keys(result).sort()).toEqual([
    'checkpoint',
    'registrationId',
    'revision',
    'step',
  ]);
});
it('sibling replacement invalidates the old link and two consumers cannot both succeed', async () => {
  await f.register();
  await f.issue();
  await f.issue();
  await expect(
    f.continuation.consume(f.delivered[0].continuation),
  ).rejects.toThrow('SIGNUP_CONTINUATION_INVALID');
  const outcomes = await Promise.allSettled([
    f.continuation.consume(f.delivered[1].continuation),
    f.continuation.consume(f.delivered[1].continuation),
  ]);
  expect(
    outcomes.filter((outcome) => outcome.status === 'fulfilled'),
  ).toHaveLength(1);
});
it('malformed, absent and expired continuations fail identically', async () => {
  await expect(f.continuation.consume('test-token-1')).rejects.toThrow(
    'SIGNUP_CONTINUATION_INVALID',
  );
  await expect(f.continuation.consume(createCeremonyToken())).rejects.toThrow(
    'SIGNUP_CONTINUATION_INVALID',
  );
  await f.register();
  await f.issue();
  await database.query(
    "UPDATE public.signup_safeguard_continuations SET expires_at=clock_timestamp()-interval '1 second'",
  );
  await expect(
    f.continuation.consume(f.delivered[0].continuation),
  ).rejects.toThrow('SIGNUP_CONTINUATION_INVALID');
});
it('consumption rechecks expiry at the atomic spend and rolls back a lost expiry race', async () => {
  await f.register();
  await f.issue();
  const original = database.query.bind(database);
  const intercept = jest
    .spyOn(database, 'query')
    .mockImplementation(async (statement, values) => {
      const text = typeof statement === 'string' ? statement : statement.text;
      if (text.includes('SET consumed_at =')) {
        await original(
          "UPDATE public.signup_safeguard_continuations SET expires_at=clock_timestamp()-interval '1 second'",
        );
      }
      return original(statement, values);
    });
  try {
    await expect(
      f.continuation.consume(f.delivered[0].continuation),
    ).rejects.toThrow('SIGNUP_CONTINUATION_INVALID');
  } finally {
    intercept.mockRestore();
  }
});
it('continuation expiry is capped by the pre-school registration deadline', async () => {
  const row = await f.register();
  await database.query(
    "UPDATE public.signup_safeguard_registrations SET expires_at=clock_timestamp()+interval '30 seconds' WHERE id=$1",
    [row.id],
  );
  await f.issue();
  const saved = await database.query<{ expires_at: Date }>(
    'SELECT expires_at FROM public.signup_safeguard_registrations WHERE id=$1',
    [row.id],
  );
  expect(f.delivered[0].expiresAt.getTime()).toBe(
    saved.rows[0].expires_at.getTime(),
  );
});
it('school-bound pending progress survives the abandonment deadline without opening school access', async () => {
  const id = await f.ready();
  await database.query(
    "UPDATE public.signup_safeguard_registrations SET expires_at=clock_timestamp()-interval '1 second' WHERE id=$1",
    [id],
  );
  expect(await f.reaper.reap({ limit: 100, dryRun: false })).toEqual([]);
  await f.issue();
  expect(
    (await f.continuation.consume(f.delivered[0].continuation)).registrationId,
  ).toBe(id);
  const school = await database.query(
    'SELECT id FROM public.schools WHERE id=$1',
    [f.school],
  );
  expect(school.rows).toHaveLength(1);
});
it('bounded dry-run previews every action, live reaper audits both expiry kinds exactly once and never deletes', async () => {
  const first = await f.register();
  const second = await f.register('second@school.example');
  f.identities.verifiedOwner.mockResolvedValue({
    subjectId: uuid(),
    mailboxDigest: f.identities.digest('mailbox', 'second@school.example'),
  });
  await f.progress.confirm(second.id);
  await f.issue('second@school.example');
  await database.query(
    "UPDATE public.signup_safeguard_registrations SET expires_at=clock_timestamp()-interval '1 second'",
  );
  const preview = await f.reaper.reap({ limit: 1, dryRun: true });
  expect(preview).toHaveLength(1);
  expect(preview[0].dryRun).toBe(true);
  const before = await database.query(
    "SELECT id FROM public.signup_safeguard_registrations WHERE status='pending'",
  );
  expect(before.rows).toHaveLength(2);
  const actions = await f.reaper.reap({ limit: 100, dryRun: false });
  expect(actions.map((line) => line.action).sort()).toEqual([
    'signup.confirmed_expired',
    'signup.unconfirmed_expired',
  ]);
  expect(actions.every((line) => line.dryRun === false)).toBe(true);
  expect(await f.reaper.reap({ limit: 100, dryRun: false })).toEqual([]);
  const audit = await database.query(
    "SELECT action FROM public.signup_safeguard_audit WHERE action IN ('signup.confirmed_expired','signup.unconfirmed_expired')",
  );
  expect(audit.rows).toHaveLength(2);
  expect(
    (
      await database.query(
        'SELECT id FROM public.signup_safeguard_registrations WHERE id=$1',
        [first.id],
      )
    ).rows,
  ).toHaveLength(1);
  await expect(
    f.continuation.consume(f.delivered[0].continuation),
  ).rejects.toThrow('SIGNUP_CONTINUATION_INVALID');
});
it('reaper rejects invalid bounds and preserves audit history', async () => {
  for (const limit of [0, 101, 1.5])
    await expect(f.reaper.reap({ limit, dryRun: false })).rejects.toThrow(
      'SIGNUP_REAPER_LIMIT_INVALID',
    );
  await expect(
    database.query('TRUNCATE public.signup_safeguard_audit'),
  ).rejects.toThrow('SIGNUP_HISTORY_IMMUTABLE');
});
it('continuation and reaper entry points refuse restricted runtimes', async () => {
  const runtime = { practice: true, releaseRestricted: true };
  const continuation = new SignupContinuationService(
    database,
    f.identities,
    f.delivery,
    runtime,
  );
  await expect(
    continuation.issue({ mailbox: f.mailbox, reservationId: uuid() }),
  ).rejects.toThrow('SIGNUP_SAFEGUARDS_PRACTICE_ONLY');
  await expect(continuation.consume('test-token-1')).rejects.toThrow(
    'SIGNUP_SAFEGUARDS_PRACTICE_ONLY',
  );
  await expect(
    new SignupReaperService(database, runtime).reap({ limit: 1, dryRun: true }),
  ).rejects.toThrow('SIGNUP_SAFEGUARDS_PRACTICE_ONLY');
});
