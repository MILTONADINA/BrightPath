import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  firstReleaseEdgeFindings,
  checkFirstReleaseNoEdge,
} from './check-first-release-no-edge.mjs';

test('enabled operation acquiring an SDK invoke fails', () => {
  assert.match(
    firstReleaseEdgeFindings(
      'enabled.ts',
      "export async function run(client) { return client.functions.invoke('send-sms'); }"
    )[0],
    /outside disabled/
  );
  assert.match(
    firstReleaseEdgeFindings(
      'enabled.ts',
      "const { invoke } = client.functions; invoke('send-sms');"
    )[0],
    /outside disabled/
  );
});
test('raw Edge URL and bracket invoke fail, comments do not establish a call', () => {
  assert.equal(
    firstReleaseEdgeFindings('enabled.ts', '// functions/v1\nconst note = 1;').length,
    0
  );
  assert.match(
    firstReleaseEdgeFindings(
      'enabled.ts',
      "fetch('https://example.test/functions/v1/send-sms');"
    )[0],
    /raw Edge/
  );
  assert.match(
    firstReleaseEdgeFindings('enabled.ts', "client.functions['invoke']('send-whatsapp');")[0],
    /outside disabled/
  );
});
test('removing a legacy pre-effect refusal fails', () => {
  const path = 'queues/provisioning-attempt-reconciliation.helper.ts';
  const source =
    "export async function deliverPendingAccountSetup(client) { refuseFirstReleaseEdgeOperation(); return client.functions.invoke('send-invitation-email'); }";
  assert.deepEqual(firstReleaseEdgeFindings(path, source), []);
  assert.match(
    firstReleaseEdgeFindings(path, source.replace('refuseFirstReleaseEdgeOperation();', ''))[0],
    /must refuse/
  );
});
test('a new invoke inside an existing legacy file fails instead of inheriting an exception', () => {
  const findings = firstReleaseEdgeFindings(
    'queues/provisioning-attempt-reconciliation.helper.ts',
    "export async function deliverPendingAccountSetup(client) { refuseFirstReleaseEdgeOperation(); await client.functions.invoke('send-invitation-email'); await client.functions.invoke('send-sms'); }"
  );
  assert.match(findings[0], /count changed/);
});
test('the actual nonempty backend source graph has no uncontained Edge invoke', () => {
  const result = checkFirstReleaseNoEdge();
  assert.ok(result.scanned > 0);
  assert.deepEqual(result.findings, []);
});
