import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { fakeStack, testFounders } from './stack.fake.mjs';

// Mutations exist only in this module's in-memory source; disk stays restored.
const source = readFileSync(new URL('./journey.mjs', import.meta.url), 'utf8');
const mutation = process.env.TWO_SCHOOL_MUTATION;
const injected = mutation ? source.replace("import assert from 'node:assert/strict';", `
import baseAssert from 'node:assert/strict';
const assert = new Proxy(baseAssert, { get(target, property) {
  const method = target[property];
  return typeof method === 'function' ? (...args) => {
    if (args.at(-1) !== ${JSON.stringify(mutation)}) return method(...args);
  } : method;
}});
`) : source;
const { twoSchoolJourney, operations } = mutation
  ? await import(`data:text/javascript,${encodeURIComponent(injected)}`)
  : await import('./journey.mjs');

const expectedLedger = [
  'two-independent-verified-founders', 'trial-start', 'both-schools-run',
  'bidirectional-read-write-list-export-isolation', 'second-trial-school-and-owner-refused',
  'early-payment-and-duplicate-stripe', 'day-thirty-read-only-retained-export',
  'failed-payment-stays-read-only', 'verified-mpesa-reopens-and-duplicate',
  'paid-lapse-grace-and-read-only', 'lapsed-payment-reopens',
];

test('complete journey uses isolated founders, both simulators, exact handoffs and only stack time', async () => {
  const stack = fakeStack();
  const founders = testFounders();
  const hostClock = Date.now();
  const result = await twoSchoolJourney({ stack, founders });
  assert.deepEqual(result, { verdict: 'DONE', ledger: expectedLedger });
  assert.ok(Date.now() >= hostClock);
  const calls = stack.transcript;
  assert.deepEqual(calls.filter((c) => c.operation === 'register').map((c) => c.body), founders.map((f, i) => ({
    email: f.email, password: f.password, intent: `person-${i}`,
  })));
  const confirms = calls.filter((c) => c.operation === 'confirm');
  assert.equal(confirms.length, 2);
  for (const confirm of confirms) assert.equal(confirm.body.proof.registration, confirm.body.registration);
  const opens = calls.filter((c) => c.operation === 'openSchool');
  assert.deepEqual(opens.map((c) => c.body), founders.map((f, i) => ({
    intent: `school-${i}`, name: f.schoolName, country: f.country, institutionType: f.institutionType,
  })));
  assert.notEqual(opens[0].session, opens[1].session);
  for (const opened of opens) {
    const writes = calls.filter((c) => c.operation === 'writeRecord' && c.session === opened.session && c.body.kind);
    assert.deepEqual(writes.map((c) => c.body.kind), ['class', 'learner', 'attendance']);
    assert.deepEqual(writes.map((c) => c.body.dependsOn.length), [0, 1, 2]);
    assert.deepEqual(writes[2].body.dependsOn.slice(0, 1), writes[1].body.dependsOn);
    for (const write of writes) assert.deepEqual(Object.keys(write.body).sort(), ['dependsOn', 'intent', 'kind', 'value']);
  }
  assert.ok(calls.indexOf(opens[1]) < calls.findIndex((c) => c.operation === 'snapshot'));
  assert.equal(source.includes('Date.now'), false);
  const deliveries = calls.filter((c) => c.operation === 'simulator');
  assert.deepEqual(deliveries.map((c) => [c.body.provider, c.body.outcome]), [
    ['stripe-simulator', 'succeeded'], ['mpesa-simulator', 'failed'],
    ['mpesa-simulator', 'succeeded'], ['mpesa-simulator', 'succeeded'],
  ]);
  for (const delivery of deliveries) {
    const callbacks = calls.filter((c) => c.operation === 'providerCallback' && c.body.event.id === delivery.body.id);
    assert.equal(callbacks.length, delivery.body.outcome === 'succeeded' ? 2 : 1);
    for (const callback of callbacks) {
      assert.equal(callback.session, undefined);
      assert.deepEqual(callback.body, { provider: delivery.body.provider, event: delivery.body });
    }
  }
  const checkout = calls.filter((c) => c.operation === 'checkout');
  assert.equal(new Set(checkout.map((c) => c.body.intent)).size, checkout.length);
  for (const attempt of checkout) assert.deepEqual(Object.keys(attempt.body).sort(), ['intent', 'quoteId']);
  assert.deepEqual([...new Set(calls.map((c) => c.operation).filter((c) => c !== 'simulator'))].sort(), [...operations].sort());
  assert.ok(!JSON.stringify(result).includes(founders[0].email));
  assert.ok(!JSON.stringify(result).includes(founders[0].password));
});

// Each adversarial adapter misreports one observation once. These are driver
// conformance tests, not claims of a database or provider implementation flaw.
export const cases = [
  ['PRACTICE_EMPTY_DATABASE_REQUIRED', 'describe', (r) => ({ ...r, runtime: 'release' })],
  ['STACK_CLOCK_READBACK', 'clockRead', (r) => r + 1, 2],
  ['TRIAL_START_SERVER_CLOCK', 'openSchool', (r) => ({ ...r, trialStart: r.trialStart + 1 })],
  ['TRIAL_THIRTY_DAYS', 'openSchool', (r) => ({ ...r, trialEnd: r.trialEnd + 1 })],
  ['VERSIONED_TRIAL_REQUIRED', 'openSchool', (r) => ({ ...r, policyVersion: null })],
  ['GUARD_SNAPSHOT_AGREEMENT', 'snapshot', (r) => ({ ...r, guardAccess: 'read-only' })],
  ['CACHE_OUTLIVES_TRIAL', 'snapshot', (r) => ({ ...r, cacheUntil: r.trialEnd + 1 })],
  ['WRITE_READBACK', 'readRecord', (r) => ({ ...r, value: 'wrong' })],
  ['RECORD_TENANT', 'writeRecord', (r) => ({ ...r, tenantId: 'foreign' })],
  ['RECORD_SCHOOL', 'writeRecord', (r) => ({ ...r, schoolId: 'foreign' })],
  ['CROSS_SCOPE_REFUSAL', 'patchRecord', () => ({ changed: true })],
  ['COLLECTION_SCOPE_LEAK', 'listRecords', (r) => [...r, { id: 'foreign' }]],
  ['SECOND_TRIAL_REFUSAL', 'requestSecondTrial', () => ({ started: true })],
  ['VERSIONED_QUOTE_REQUIRED', 'quote', (r) => ({ ...r, priceVersion: null })],
  ['COUNTRY_PROVIDER', 'quote', (r) => ({ ...r, provider: 'mpesa-simulator' })],
  ['EARLY_PAYMENT_START', 'snapshot', (r, input) => {
    for (const school of input.schools.values()) {
      if (school.schoolId === r.schoolId) school.paidStart = r.paidStart + 1;
    }
    return { ...r, paidStart: r.paidStart + 1 };
  },
    ({ body }) => body.checkpoint === 'payment-succeeded-after'],
  ['ACCESS_STATE', 'snapshot', (r) => ({ ...r, access: 'paid' })],
  ['READ_ONLY_WRITE_REFUSAL', 'writeRecord', () => ({ changed: true }),
    ({ body }) => body.intent === 'closed-write'],
  ['READ_ONLY_EXPORT', 'exportRecords', () => [], 3],
  ['CALLBACK_OUTCOME', 'providerCallback', () => ({ outcome: 'indeterminate' })],
  ['VERIFIED_PAYMENT_COUNT', 'snapshot', (r) => ({ ...r, verifiedPayments: r.verifiedPayments + 1 }),
    ({ body }) => body.checkpoint === 'payment-succeeded-after'],
  ['DUPLICATE_CALLBACK_CHANGED_STATE', 'snapshot', (r) => ({ ...r, verifiedPayments: r.verifiedPayments + 1 }),
    ({ body }) => body.checkpoint === 'payment-duplicate'],
  ['FAILED_PAYMENT_CHANGED_ACCESS', 'snapshot', (r) => ({ ...r, cacheUntil: r.cacheUntil + 1 }),
    ({ body }) => body.checkpoint === 'payment-failed-after'],
  ['REOPEN_WRITE_READBACK', 'readRecord', (r) => ({ ...r, value: 'wrong' }),
    ({ result }) => result.value === 'resumed'],
  ['FOURTEEN_DAY_GRACE', 'snapshot', (r) => ({ ...r, graceEnd: r.graceEnd + 1 }),
    ({ body }) => body.checkpoint === 'state-grace'],
  ['LAPSED_WRITE_REFUSAL', 'writeRecord', () => ({ changed: true }),
    ({ body }) => body.intent === 'lapsed-write'],
  ['LAPSED_EXPORT_RETAINED', 'exportRecords', () => [], 4],
  ['RETURNED_WRITE_READBACK', 'readRecord', (r) => ({ ...r, value: 'wrong' }),
    ({ result }) => result.value === 'returned'],
];
for (const [guard, operation, corrupt, occurrence = 1] of cases) {
  test(`rejects broken observation: ${guard}`, async () => {
    let count = 0;
    let corrupted = false;
    const stack = fakeStack({ fault: (input) => {
      if (input.operation === operation && !corrupted) {
        const matches = typeof occurrence === 'function' ? occurrence(input) : ++count === occurrence;
        if (matches) { corrupted = true; return corrupt(input.result, input); }
      }
      return input.result;
    } });
    await assert.rejects(twoSchoolJourney({ stack, founders: testFounders() }),
      (error) => error.message.includes(guard));
  });
}

test('refuses missing ports and same person before registration', async () => {
  await assert.rejects(twoSchoolJourney({ stack: {}, founders: testFounders() }), /PORT_REQUIRED/);
  const founders = testFounders();
  founders[1].email = founders[0].email;
  const stack = fakeStack();
  await assert.rejects(twoSchoolJourney({ stack, founders }), /DISTINCT_FOUNDERS_REQUIRED/);
  assert.equal(stack.transcript.length, 0);
});

test('a transport error stops the driver without fabricating a completed ledger', async () => {
  const stack = fakeStack({ fault: ({ operation, result }) => {
    if (operation === 'confirm') throw new Error('PRACTICE_TRANSPORT_UNAVAILABLE');
    return result;
  } });
  await assert.rejects(twoSchoolJourney({ stack, founders: testFounders() }), /PRACTICE_TRANSPORT_UNAVAILABLE/);
  assert.equal(stack.transcript.some((c) => c.operation === 'openSchool'), false);
});
