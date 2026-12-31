import { SignupTestDatabase } from './signup-database.spec-helper';
import { fixture, policy, practice, uuid } from './signup-fixture.spec-helper';
import { SignupBudgetsService } from './signup-budgets.service';
import { SignupProgressService } from './signup-progress.service';
import { readSignupPolicy, validateSignupPolicy } from './signup-policy.helper';
import { liveSignup } from './signup-progress.helper';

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

it('validates positive bounded versioned policy and a zero SMS allowance', async () => {
  expect(() =>
    validateSignupPolicy({ ...policy, trialSmsAllowance: 0 }),
  ).not.toThrow();
  for (const bad of [
    { ...policy, version: '' },
    { ...policy, windowSeconds: 0 },
    { ...policy, windowSeconds: 2147483648 },
    { ...policy, trialSmsAllowance: -1 },
    { ...policy, trialSmsAllowance: 0.5 },
    { ...policy, trialSmsAllowance: 2147483648 },
  ])
    expect(() => validateSignupPolicy(bad)).toThrow('SIGNUP_POLICY_INVALID');
  await expect(
    database.transaction((sql) => readSignupPolicy(sql, 'missing')),
  ).rejects.toThrow('SIGNUP_POLICY_UNAVAILABLE');
});

it.each(['address', 'mailbox', 'device', 'global'] as const)(
  'budget %s is durable across instances, all-or-none, and reserves before work',
  async (dimension) => {
    const configured = {
      ...policy,
      version: 'budget-one',
      limits: { ...policy.limits, [dimension]: 1 },
    };
    await f.budgets.publish(configured);
    const input = { ...f.reserveInput(), policyVersion: configured.version };
    expect(await f.budgets.reserve(input)).toEqual({ admitted: true });
    const second = new SignupBudgetsService(database, f.identities, practice);
    expect(await second.reserve({ ...input, requestId: uuid() })).toEqual({
      admitted: false,
    });
    const count = await database.query<{ total: number }>(
      'SELECT sum(used)::integer AS total FROM public.signup_safeguard_budgets',
    );
    expect(count.rows[0].total).toBe(4);
  },
);
it('interleaves independent instances without overspending a global reservation', async () => {
  await f.budgets.publish({
    ...policy,
    version: 'global-two',
    limits: { ...policy.limits, global: 2 },
  });
  const other = new SignupBudgetsService(database, f.identities, practice);
  const results = await Promise.all(
    Array.from({ length: 8 }, (_, index) =>
      (index % 2 ? f.budgets : other).reserve({
        ...f.reserveInput(),
        policyVersion: 'global-two',
      }),
    ),
  );
  expect(results.filter((result) => result.admitted)).toHaveLength(2);
});
it('shared NAT admits distinct mailbox/device budgets rather than treating IP as a person', async () => {
  await f.budgets.publish({
    ...policy,
    version: 'nat-two',
    limits: { address: 2, mailbox: 1, device: 1, global: 2 },
  });
  const input = { ...f.reserveInput(), policyVersion: 'nat-two' };
  expect((await f.budgets.reserve(input)).admitted).toBe(true);
  expect(
    (
      await f.budgets.reserve({
        ...input,
        requestId: uuid(),
        mailbox: 'other@school.example',
        deviceHandle: 'device-2',
      })
    ).admitted,
  ).toBe(true);
});
it('reservation replay cannot change identity/purpose, refresh expiry or be charged twice', async () => {
  const input = f.reserveInput();
  await f.budgets.reserve(input);
  expect((await f.budgets.reserve(input)).admitted).toBe(true);
  await expect(
    f.budgets.reserve({ ...input, mailbox: 'other@school.example' }),
  ).rejects.toThrow('SIGNUP_RESERVATION_CONFLICT');
  await database.query(
    "UPDATE public.signup_safeguard_reservations SET expires_at = clock_timestamp() - interval '1 second' WHERE id = $1",
    [input.requestId],
  );
  expect((await f.budgets.reserve(input)).admitted).toBe(false);
  const counters = await database.query<{ used: number }>(
    'SELECT used FROM public.signup_safeguard_budgets',
  );
  expect(counters.rows.every((row) => row.used === 1)).toBe(true);
});
it('counter window rollover uses the database clock', async () => {
  await f.reserve();
  await database.query(
    'UPDATE public.signup_safeguard_budgets SET bucket = bucket - 1, used = 100',
  );
  expect((await f.budgets.reserve(f.reserveInput())).admitted).toBe(true);
});
it('refuses missing device/address/mailbox and unavailable identity proof', async () => {
  await expect(
    f.budgets.reserve({ ...f.reserveInput(), address: '' }),
  ).rejects.toThrow('SIGNUP_BUDGET_IDENTITY_REQUIRED');
  await expect(
    f.budgets.reserve({ ...f.reserveInput(), mailbox: ' ' }),
  ).rejects.toThrow('SIGNUP_BUDGET_IDENTITY_REQUIRED');
  f.identities.device.mockResolvedValue('');
  await expect(f.budgets.reserve(f.reserveInput())).rejects.toThrow(
    'SIGNUP_BUDGET_IDENTITY_REQUIRED',
  );
});
it('immutable policy refuses modification and deletion without changing its version', async () => {
  await expect(
    database.query('UPDATE public.signup_safeguard_policies SET data = data'),
  ).rejects.toThrow('SIGNUP_HISTORY_IMMUTABLE');
  await expect(
    database.query('DELETE FROM public.signup_safeguard_policies'),
  ).rejects.toThrow('SIGNUP_HISTORY_IMMUTABLE');
  await expect(f.budgets.publish(policy)).rejects.toThrow('duplicate key');
});
it('register requires a matching unexpired registration cost reservation, never a resume reservation', async () => {
  await expect(
    f.progress.register({
      id: uuid(),
      mailbox: f.mailbox,
      reservationId: uuid(),
    }),
  ).rejects.toThrow('SIGNUP_RESERVATION_REQUIRED');
  const reservationId = await f.reserve(f.mailbox, 'continuation');
  await expect(
    f.progress.register({ id: uuid(), mailbox: f.mailbox, reservationId }),
  ).rejects.toThrow('SIGNUP_RESERVATION_REQUIRED');
});
it('register replay retains exact checkpoint and does not extend lifetime', async () => {
  const reservationId = await f.reserve();
  const input = {
    id: uuid(),
    mailbox: ' OWNER@SCHOOL.EXAMPLE ',
    reservationId,
  };
  const original = await f.progress.register(input);
  expect(original.step).toBe('confirm_email');
  expect(await f.progress.register(input)).toEqual(original);
  const otherReservation = await f.reserve('other@school.example');
  await expect(
    f.progress.register({
      ...input,
      mailbox: 'other@school.example',
      reservationId: otherReservation,
    }),
  ).rejects.toThrow('SIGNUP_REGISTRATION_CONFLICT');
});
it('a reservation creates at most one registration, including when a prior one expires', async () => {
  const reservationId = await f.reserve();
  const first = await f.progress.register({
    id: uuid(),
    mailbox: f.mailbox,
    reservationId,
  });
  await database.query(
    "UPDATE public.signup_safeguard_registrations SET status = 'expired' WHERE id = $1",
    [first.id],
  );
  await expect(
    f.progress.register({ id: uuid(), mailbox: f.mailbox, reservationId }),
  ).rejects.toThrow('duplicate key');
});
it('confirm binds registration-specific mailbox proof and cannot extend confirmed lifetime on replay', async () => {
  const row = await f.register();
  const confirmed = await f.progress.confirm(row.id);
  expect(confirmed.subject_id).toBe(f.subject);
  expect(confirmed.step).toBe('school_details');
  expect(
    confirmed.expires_at.getTime() - row.expires_at.getTime(),
  ).toBeGreaterThan(3500000);
  expect(await f.progress.confirm(row.id)).toEqual(confirmed);
  f.identities.verifiedOwner.mockResolvedValue({
    subjectId: f.subject,
    mailboxDigest: 'different',
  });
  await expect(f.progress.confirm(row.id)).rejects.toThrow(
    'SIGNUP_OWNER_PROOF_INVALID',
  );
  f.identities.verifiedOwner.mockResolvedValue({
    subjectId: uuid(),
    mailboxDigest: f.identities.digest('mailbox', f.mailbox),
  });
  await expect(f.progress.confirm(row.id)).rejects.toThrow(
    'SIGNUP_OWNER_PROOF_INVALID',
  );
});
it('progress CAS preserves exact quote/payment references and rejects stale revision/unconfirmed writes', async () => {
  const row = await f.register();
  const checkpoint = { quoteRef: 'quote-1', paymentAttemptRef: 'attempt-1' };
  await expect(
    f.progress.checkpoint({
      id: row.id,
      revision: 0,
      step: 'quote',
      checkpoint,
    }),
  ).rejects.toThrow('SIGNUP_PROGRESS_CONFLICT');
  const confirmed = await f.progress.confirm(row.id);
  const saved = await f.progress.checkpoint({
    id: row.id,
    revision: confirmed.revision,
    step: 'payment_pending',
    checkpoint,
  });
  expect(saved.checkpoint).toEqual(checkpoint);
  expect(saved.revision).toBe(confirmed.revision + 1);
  await expect(
    f.progress.checkpoint({
      id: row.id,
      revision: confirmed.revision,
      step: 'quote',
      checkpoint,
    }),
  ).rejects.toThrow('SIGNUP_PROGRESS_CONFLICT');
  await expect(
    f.progress.checkpoint({
      id: row.id,
      revision: saved.revision,
      step: 'quote',
      checkpoint: { quoteRef: 'x'.repeat(201), paymentAttemptRef: null },
    }),
  ).rejects.toThrow('SIGNUP_CHECKPOINT_INVALID');
});
it('school attachment requires confirmation and server readback, and cannot be swapped', async () => {
  const row = await f.register();
  await expect(f.progress.attachSchool(row.id)).rejects.toThrow(
    'SIGNUP_CONFIRMATION_REQUIRED',
  );
  await f.progress.confirm(row.id);
  await f.progress.attachSchool(row.id);
  await f.progress.attachSchool(row.id);
  f.identities.schoolBinding.mockResolvedValue({
    tenantId: uuid(),
    schoolId: uuid(),
    schoolIdentity: 'other-school',
  });
  await expect(f.progress.attachSchool(row.id)).rejects.toThrow(
    'SIGNUP_SCHOOL_BINDING_CONFLICT',
  );
});
it('database rejects a school from a different tenant, independently of the application', async () => {
  const row = await f.register();
  await f.progress.confirm(row.id);
  const stranger = uuid();
  await database.query('INSERT INTO public.tenants (id) VALUES ($1)', [
    stranger,
  ]);
  await expect(
    database.query(
      'UPDATE public.signup_safeguard_registrations SET tenant_id=$2, school_id=$3 WHERE id=$1',
      [row.id, stranger, f.school],
    ),
  ).rejects.toThrow('SIGNUP_SCHOOL_BINDING_CONFLICT');
});
it('missing, expired, completed and reaped registrations fail closed', async () => {
  await expect(
    database.transaction((sql) => liveSignup(sql, uuid())),
  ).rejects.toThrow('SIGNUP_CONTINUATION_INVALID');
  const row = await f.register();
  await database.query(
    "UPDATE public.signup_safeguard_registrations SET expires_at = clock_timestamp() - interval '1 second' WHERE id=$1",
    [row.id],
  );
  await expect(f.progress.confirm(row.id)).rejects.toThrow(
    'SIGNUP_CONTINUATION_INVALID',
  );
  await database.query(
    "UPDATE public.signup_safeguard_registrations SET expires_at = clock_timestamp() + interval '1 hour', step='complete' WHERE id=$1",
    [row.id],
  );
  await expect(f.progress.confirm(row.id)).rejects.toThrow(
    'SIGNUP_CONTINUATION_INVALID',
  );
  await database.query(
    "UPDATE public.signup_safeguard_registrations SET step='confirm_email', status='expired' WHERE id=$1",
    [row.id],
  );
  await expect(f.progress.confirm(row.id)).rejects.toThrow(
    'SIGNUP_CONTINUATION_INVALID',
  );
});
it('all registration and budget entry points refuse a restricted or non-practice runtime before effects', async () => {
  for (const runtime of [
    { practice: false, releaseRestricted: false },
    { practice: true, releaseRestricted: true },
  ]) {
    const budgets = new SignupBudgetsService(database, f.identities, runtime);
    const progress = new SignupProgressService(database, f.identities, runtime);
    await expect(budgets.publish(policy)).rejects.toThrow(
      'SIGNUP_SAFEGUARDS_PRACTICE_ONLY',
    );
    await expect(budgets.reserve(f.reserveInput())).rejects.toThrow(
      'SIGNUP_SAFEGUARDS_PRACTICE_ONLY',
    );
    await expect(
      progress.register({
        id: uuid(),
        mailbox: f.mailbox,
        reservationId: uuid(),
      }),
    ).rejects.toThrow('SIGNUP_SAFEGUARDS_PRACTICE_ONLY');
    await expect(progress.confirm(uuid())).rejects.toThrow(
      'SIGNUP_SAFEGUARDS_PRACTICE_ONLY',
    );
    await expect(
      progress.checkpoint({
        id: uuid(),
        revision: 0,
        step: 'quote',
        checkpoint: { quoteRef: null, paymentAttemptRef: null },
      }),
    ).rejects.toThrow('SIGNUP_SAFEGUARDS_PRACTICE_ONLY');
    await expect(progress.attachSchool(uuid())).rejects.toThrow(
      'SIGNUP_SAFEGUARDS_PRACTICE_ONLY',
    );
  }
});
