import assert from 'node:assert/strict';

const DAY = 24 * 60 * 60 * 1000;
const POLICY_DAYS = 30;
const GRACE_DAYS = 14;

// Semantic test ports, NOT HTTP routes or release-catalogue operation names.
// The integration owner binds these to the stack's own clock, BFF and simulators.
export const operations = Object.freeze([
  'describe', 'clockRead', 'clockSet', 'register', 'receiveConfirmation', 'confirm',
  'openSchool', 'snapshot', 'writeRecord', 'readRecord', 'listRecords', 'exportRecords',
  'patchRecord', 'quote', 'checkout', 'providerCallback', 'requestSecondTrial',
]);

// The shared context of the phases below. A binding that cannot run the whole
// journey runs the phases it can, with the same assertions.
export async function journeyContext({ stack, founders }) {
  assert.equal(typeof stack?.call, 'function', 'PORT_REQUIRED');
  assert.equal(founders?.length, 2, 'TWO_FOUNDERS_REQUIRED');
  assert.notEqual(founders[0].email, founders[1].email, 'DISTINCT_FOUNDERS_REQUIRED');
  const call = (operation, session, body = {}) => stack.call(operation, { session, body });
  const move = async (instant) => {
    await call('clockSet', undefined, { instant });
    assert.equal(await call('clockRead'), instant, 'STACK_CLOCK_READBACK');
  };
  const readState = (school, checkpoint) => call('snapshot', school.session, { checkpoint });
  const state = async (school, access) => {
    const result = await readState(school, `state-${access}`);
    assert.equal(result.access, access, 'ACCESS_STATE');
    assert.equal(result.guardAccess, access, 'GUARD_SNAPSHOT_AGREEMENT');
    assert.equal(result.tenantId, school.tenantId, 'SNAPSHOT_TENANT');
    assert.equal(result.schoolId, school.schoolId, 'SNAPSHOT_SCHOOL');
    if (access === 'trial') {
      assert.ok(result.cacheUntil <= school.trialEnd, 'CACHE_OUTLIVES_TRIAL');
    }
    return result;
  };
  return { call, founders, move, readState, state };
}

export async function openSchools({ call, state, founders }, start) {
  const schools = await Promise.all(founders.map(async (founder, index) => {
    const registration = await call('register', undefined, {
      email: founder.email, password: founder.password, intent: `person-${index}`,
    });
    const proof = await call('receiveConfirmation', undefined, { registration });
    const { session } = await call('confirm', undefined, { registration, proof });
    assert.ok(session, 'SESSION_REQUIRED');
    const opened = await call('openSchool', session, {
      intent: `school-${index}`, name: founder.schoolName, country: founder.country,
      institutionType: founder.institutionType,
    });
    assert.ok(opened.tenantId && opened.schoolId, 'SERVER_SCOPE_REQUIRED');
    assert.equal(opened.trialStart, start, 'TRIAL_START_SERVER_CLOCK');
    assert.equal(opened.trialEnd, start + POLICY_DAYS * DAY, 'TRIAL_THIRTY_DAYS');
    assert.ok(opened.policyVersion, 'VERSIONED_TRIAL_REQUIRED');
    return { ...opened, session, index };
  }));
  const [a, b] = schools;
  assert.notEqual(a.session, b.session, 'DISTINCT_SESSIONS');
  assert.notEqual(a.tenantId, b.tenantId, 'DISTINCT_TENANTS');
  assert.notEqual(a.schoolId, b.schoolId, 'DISTINCT_SCHOOLS');
  for (const school of schools) await state(school, 'trial');
  return schools;
}

export async function runWorkloads({ call }, schools, kinds = ['class', 'learner', 'attendance']) {
  // Writes are interleaved; independent reads, lists and exports must agree.
  return Promise.all(schools.map(async (school) => {
    const completed = [];
    for (const kind of kinds) {
      const record = await call('writeRecord', school.session, {
        intent: `record-${school.index}-${kind}`, kind, dependsOn: completed.map((item) => item.id),
        value: `school-work-${school.index}`,
      });
      assert.ok(record.id, 'RECORD_ID_REQUIRED');
      assert.equal(record.tenantId, school.tenantId, 'RECORD_TENANT');
      assert.equal(record.schoolId, school.schoolId, 'RECORD_SCHOOL');
      assert.deepEqual(await call('readRecord', school.session, { id: record.id }), record, 'WRITE_READBACK');
      completed.push(record);
    }
    return completed;
  }));
}

export async function proveIsolation({ call }, schools, workloads, collections = ['listRecords', 'exportRecords']) {
  const records = workloads.map((workload) => workload.at(-1));
  for (const [index, school] of schools.entries()) {
    const foreign = records[1 - index];
    const before = await call('readRecord', schools[1 - index].session, { id: foreign.id });
    for (const operation of ['readRecord', 'patchRecord']) {
      const result = await call(operation, school.session, {
        id: foreign.id, tenantId: schools[1 - index].tenantId,
        schoolId: schools[1 - index].schoolId, value: 'foreign-change',
      });
      assert.deepEqual(result, { refused: 'SCOPE_DENIED' }, 'CROSS_SCOPE_REFUSAL');
    }
    for (const operation of collections) {
      assert.deepEqual(await call(operation, school.session, {
        tenantId: schools[1 - index].tenantId, schoolId: schools[1 - index].schoolId,
      }), workloads[index], 'COLLECTION_SCOPE_LEAK');
    }
    assert.deepEqual(await call('readRecord', schools[1 - index].session, { id: foreign.id }), before,
      'FOREIGN_WRITE_CHANGED_DATA');
  }
}

// Trial end minus one millisecond is still the trial; the end instant is read-only.
export async function expireTrial({ call, move, state }, school) {
  await move(school.trialEnd - 1);
  await state(school, 'trial');
  await move(school.trialEnd);
  await state(school, 'read-only');
  assert.deepEqual(await call('writeRecord', school.session, { intent: 'closed-write', value: 'no' }),
    { refused: 'READ_ONLY' }, 'READ_ONLY_WRITE_REFUSAL');
}

export async function twoSchoolJourney({ stack, founders }) {
  const context = await journeyContext({ stack, founders });
  const { call, move, readState, state } = context;
  const description = await call('describe');
  assert.deepEqual(description, {
    runtime: 'practice', database: 'empty', clock: 'stack-test-clock',
    providers: ['mpesa-simulator', 'stripe-simulator'],
  }, 'PRACTICE_EMPTY_DATABASE_REQUIRED');
  const start = await call('clockRead');
  assert.ok(Number.isSafeInteger(start), 'STACK_CLOCK_REQUIRED');
  const ledger = [];
  const mark = (point) => ledger.push(point); // No identities, cookies or mail material.
  const schools = await openSchools(context, start);
  const [a, b] = schools;
  mark('two-independent-verified-founders');
  mark('trial-start');

  const workloads = await runWorkloads(context, schools);
  const records = workloads.map((workload) => workload.at(-1));
  mark('both-schools-run');
  await proveIsolation(context, schools, workloads);
  mark('bidirectional-read-write-list-export-isolation');

  for (const scope of ['school', 'verified-owner-email']) {
    const before = await readState(a, 'second-trial-before');
    assert.deepEqual(await call('requestSecondTrial', a.session, { scope, intent: `retry-${scope}` }),
      { refused: 'TRIAL_ALREADY_USED' }, 'SECOND_TRIAL_REFUSAL');
    assert.deepEqual(await readState(a, 'second-trial-after'), before, 'SECOND_TRIAL_CHANGED_STATE');
  }
  mark('second-trial-school-and-owner-refused');

  let paymentSequence = 0;
  const pay = async (school, outcome) => {
    const quote = await call('quote', school.session);
    assert.ok(quote.id && quote.priceVersion && quote.regionVersion, 'VERSIONED_QUOTE_REQUIRED');
    assert.equal(quote.country, founders[school.index].country, 'QUOTE_COUNTRY');
    assert.ok(Number.isSafeInteger(quote.activeStudents) && quote.activeStudents >= 0, 'ACTIVE_STUDENT_COUNT');
    assert.ok(Number.isSafeInteger(quote.amountMinor) && quote.amountMinor > 0, 'EXACT_QUOTE_AMOUNT');
    const provider = quote.country === 'KE' ? 'mpesa-simulator' : 'stripe-simulator';
    assert.equal(quote.provider, provider, 'COUNTRY_PROVIDER');
    const attempt = await call('checkout', school.session, {
      quoteId: quote.id, intent: `pay-${school.index}-${++paymentSequence}`,
    });
    const before = await readState(school, `payment-${outcome}-before`);
    const event = await stack.simulators[provider].deliver({ attempt, outcome });
    const result = await call('providerCallback', undefined, { provider, event });
    assert.equal(result.outcome, outcome, 'CALLBACK_OUTCOME');
    const after = await readState(school, `payment-${outcome}-after`);
    if (outcome === 'failed') {
      assert.deepEqual(after, before, 'FAILED_PAYMENT_CHANGED_ACCESS');
    } else {
      assert.equal(after.verifiedPayments, before.verifiedPayments + 1, 'VERIFIED_PAYMENT_COUNT');
      assert.ok(after.paidStart >= school.trialEnd, 'PAID_PERIOD_BEFORE_TRIAL_END');
      assert.ok(after.paidEnd > after.paidStart, 'PAID_PERIOD_REQUIRED');
      await call('providerCallback', undefined, { provider, event });
      assert.deepEqual(await readState(school, 'payment-duplicate'), after, 'DUPLICATE_CALLBACK_CHANGED_STATE');
    }
    return after;
  };
  // B pays early; paid time must not consume remaining trial time.
  const early = await pay(b, 'succeeded');
  assert.equal(early.paidStart, b.trialEnd, 'EARLY_PAYMENT_START');
  await state(b, 'trial');
  mark('early-payment-and-duplicate-stripe');
  await expireTrial(context, a);
  await state(b, 'paid');
  assert.deepEqual(await call('exportRecords', a.session), workloads[0], 'READ_ONLY_EXPORT');
  mark('day-thirty-read-only-retained-export');
  await pay(a, 'failed');
  await state(a, 'read-only');
  mark('failed-payment-stays-read-only');
  await pay(a, 'succeeded');
  const paid = await state(a, 'paid');
  assert.deepEqual(await call('readRecord', a.session, { id: records[0].id }), records[0], 'REOPEN_RETAINED_DATA');
  const reopened = await call('writeRecord', a.session, { intent: 'reopened-write', value: 'resumed' });
  assert.deepEqual(await call('readRecord', a.session, { id: reopened.id }), reopened, 'REOPEN_WRITE_READBACK');
  mark('verified-mpesa-reopens-and-duplicate');
  await move(paid.paidEnd);
  const grace = await state(a, 'grace');
  assert.equal(grace.graceEnd, paid.paidEnd + GRACE_DAYS * DAY, 'FOURTEEN_DAY_GRACE');
  await move(grace.graceEnd - 1);
  await state(a, 'grace');
  await move(grace.graceEnd);
  await state(a, 'read-only');
  assert.deepEqual(await call('writeRecord', a.session, { intent: 'lapsed-write', value: 'no' }),
    { refused: 'READ_ONLY' }, 'LAPSED_WRITE_REFUSAL');
  assert.deepEqual(await call('exportRecords', a.session), [...workloads[0], reopened], 'LAPSED_EXPORT_RETAINED');
  mark('paid-lapse-grace-and-read-only');
  await pay(a, 'succeeded');
  await state(a, 'paid');
  const returned = await call('writeRecord', a.session, { intent: 'returned-write', value: 'returned' });
  assert.deepEqual(await call('readRecord', a.session, { id: returned.id }), returned, 'RETURNED_WRITE_READBACK');
  mark('lapsed-payment-reopens');
  return { verdict: 'DONE', ledger };
}
