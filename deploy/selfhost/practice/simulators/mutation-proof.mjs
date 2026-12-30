import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';

// Mutation copies never touch the working tree. Deliberately broken children
// must fail an identified behavioural assertion, not merely fail to import.
const root = dirname(fileURLToPath(import.meta.url));
const scratch = mkdtempSync(join(homedir(), '.hermes/cache/scratch/provider-simulator-mutations-'));
const sources = readdirSync(root).filter((file) => file.endsWith('.mjs'));
const mutations = [];
function replaceUnique(text, before, after, id) {
  assert.ok(text.includes(before), `Mutation anchor missing: ${id}`);
  assert.equal(text.indexOf(before), text.lastIndexOf(before), `Ambiguous anchor: ${id}`);
  return text.replace(before, after);
}
assert.equal(replaceUnique('anchor', 'anchor', 'changed', 'probe'), 'changed');
assert.throws(() => replaceUnique('other', 'anchor', 'changed', 'probe'), /Mutation anchor missing/);
assert.throws(() => replaceUnique('anchor anchor', 'anchor', 'changed', 'probe'), /Ambiguous anchor/);
console.log('MUTATION harness: unique anchor accepted; missing and ambiguous anchors refused');
function add(id, file, before, after, suite, test) {
  mutations.push({ id, file, before, after, suite, test });
}
for (const provider of ['stripe', 'mpesa', 'email', 'sms']) {
  const test = `${provider}: late duplicate and out-of-order delivery`;
  add(`${provider}-late`, 'runtime.mjs', 'event.due > state.now', 'false', provider, test);
  add(`${provider}-duplicate`, 'runtime.mjs', 'remaining: 1 + plan.duplicates', 'remaining: 1', provider, test);
  add(`${provider}-order`, 'runtime.mjs', 'for (const event of selected)', 'for (const event of selected.reverse())', provider, test);
}
for (const provider of ['stripe', 'mpesa']) {
  add(`${provider}-retry`, 'runtime.mjs', 'else event.due = state.now + delay',
    'else event.due = state.now', provider, `${provider}: initiation refusal and consumer retry`);
}
add('stripe-refusal', 'stripe.mjs', 'const response = plan.reject ?', 'const response = false ?',
  'stripe', 'stripe: initiation refusal and consumer retry');
add('mpesa-refusal', 'mpesa.mjs', 'if (plan.reject) return', 'if (false) return',
  'mpesa', 'mpesa: initiation refusal and consumer retry');
add('email-refusal', 'sinks.mjs', "if (plan.reject) return { httpStatus: 503, payload: { name:",
  "if (false) return { httpStatus: 503, payload: { name:", 'email', 'email: initiation refusal and consumer retry');
add('sms-refusal', 'sinks.mjs', "if (plan.reject) return { httpStatus: 503, payload: { error:",
  "if (false) return { httpStatus: 503, payload: { error:", 'sms', 'sms: initiation refusal and consumer retry');
add('stripe-success', 'stripe.mjs', "amount_received: plan.outcome === 'success' ? record.amount : 0",
  'amount_received: 0', 'stripe', 'stripe: exact creation, idempotency, confirmation and signed raw bytes');
add('stripe-decline', 'stripe.mjs', "code: 'card_declined'", "code: 'incorrect_number'", 'stripe',
  'stripe: form encoding, decline and cached initiation error');
add('stripe-signature', 'stripe.mjs', '.update(`${timestamp}.${event.body}`)', '.update(event.body)', 'stripe',
  'stripe: exact creation, idempotency, confirmation and signed raw bytes');
add('stripe-idempotency', 'stripe.mjs', 'prior.fingerprint === fingerprint', 'true', 'stripe',
  'stripe: exact creation, idempotency, confirmation and signed raw bytes');
add('mpesa-success', 'mpesa.mjs', "plan.outcome === 'success' ? 0 : 1032", '1032', 'mpesa',
  'mpesa: STK acknowledgment is not settlement; exact callback and query');
add('mpesa-failure', 'mpesa.mjs', "plan.outcome === 'success' ? 0 : 1032", '0', 'mpesa',
  'mpesa: cancellation omits success metadata; invalid requests refuse');
add('mpesa-password', 'mpesa.mjs', 'body.Password === expected', 'true', 'mpesa',
  'mpesa: STK acknowledgment is not settlement; exact callback and query');
add('email-success', 'sinks.mjs', "provider: 'email', status: plan.outcome === 'success' ? 'captured' : 'failed'",
  "provider: 'email', status: 'failed'", 'email',
  'email: capture exact message only in memory; fail and invalid input');
add('email-failure', 'sinks.mjs', "provider: 'email', status: plan.outcome === 'success' ? 'captured' : 'failed'",
  "provider: 'email', status: 'captured'", 'email',
  'email: capture exact message only in memory; fail and invalid input');
add('sms-success', 'sinks.mjs', "plan.outcome === 'success' ? 101 : 500", '500', 'sms',
  'sms: exact multi-recipient form, failure and no delivery network');
add('sms-failure', 'sinks.mjs', "plan.outcome === 'success' ? 101 : 500", '101', 'sms',
  'sms: exact multi-recipient form, failure and no delivery network');
add('practice-marker', 'runtime.mjs', 'marker === MARKER', 'true', 'runtime',
  'runtime: practice marker and loopback-only callback guards');
add('callback-locality', 'runtime.mjs', "url.hostname === '127.0.0.1'", 'true', 'runtime',
  'runtime: practice marker and loopback-only callback guards');
add('control-auth', 'runtime.mjs', 'req.headers.authorization === `Bearer ${state.auth}`', 'true', 'runtime',
  'runtime: control auth, input limits, host and browser refusal');
add('capacity', 'runtime.mjs', 'this.records.size < limit && this.events.size < limit', 'true', 'runtime',
  'runtime: control auth, input limits, host and browser refusal');
add('dispatch-concurrency', 'runtime.mjs', 'event.delivered || event.exhausted || event.busy ||',
  'event.delivered || event.exhausted ||', 'runtime',
  'runtime: bounded retries, redirect refusal and concurrent dispatch claim');
add('browser-origin', 'runtime.mjs', '!req.headers.origin', 'true', 'runtime',
  'runtime: control auth, input limits, host and browser refusal');
add('host-binding', 'runtime.mjs', "/^127\\.0\\.0\\.1:\\d+$/.test(req.headers.host ?? '')", 'true', 'runtime',
  'runtime: control auth, input limits, host and browser refusal');
add('json-object', 'runtime.mjs', "parsed && typeof parsed === 'object' && !Array.isArray(parsed)", 'true', 'runtime',
  'runtime: control auth, input limits, host and browser refusal');
add('provider-state-once', 'runtime.mjs', 'if (event.attempts === 0) event.onAttempt();', 'event.onAttempt();', 'stripe',
  'stripe: old callback replay cannot regress state; failed idempotency cache is bounded');
add('idempotency-capacity', 'stripe.mjs', '!key || idempotency.size < state.limit', 'true', 'stripe',
  'stripe: old callback replay cannot regress state; failed idempotency cache is bounded');
for (const [index, mutation] of mutations.entries()) {
  const target = mkdtempSync(join(scratch, `${index}-`));
  for (const source of sources) {
    let text = readFileSync(join(root, source), 'utf8');
    if (source === mutation.file) {
      text = replaceUnique(text, mutation.before, mutation.after, mutation.id);
    }
    writeFileSync(join(target, source), text);
  }
  const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=1', join(target, `${mutation.suite}.test.mjs`)],
    { encoding: 'utf8', timeout: 30000, maxBuffer: 1048576 });
  assert.equal(result.error, undefined, `Child failed to run: ${mutation.id}`);
  assert.notEqual(result.status, 0, `Mutation survived: ${mutation.id}`);
  const failure = result.stdout.split('\n').find((line) => line.startsWith('not ok ') && line.endsWith(mutation.test));
  assert.ok(failure && result.stdout.includes('ERR_ASSERTION'), `Wrong failure: ${mutation.id}`);
  console.log(`MUTATION expected-fail ${mutation.id}: ${failure}`);
}
console.log(`MUTATIONS killed ${mutations.length}/${mutations.length}; working-tree sources unchanged`);
