#!/usr/bin/env node
/** P3 / INV-AUTHZ-171 / INV-SEC-257. Diagnostics only: never signs or activates. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { mkdtempSync, readFileSync, unlinkSync, rmdirSync } from 'node:fs';

const root = fileURLToPath(new URL('../', import.meta.url));
const baseline = 'e5f51cd158';
const cataloguePath = 'backend/src/release-catalogue/release-catalogue.entries.ts';
function baselineSource(path) {
  const result = spawnSync('git', ['show', `${baseline}:${path}`], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}
function location(path, text) {
  const lines = baselineSource(path).split('\n');
  const index = lines.findIndex((line) => line.includes(text));
  assert.ok(index >= 0, `missing inventory source: ${path}:${text}`);
  return `${path}:${index + 1}`;
}
if (process.argv[2] === '--report') {
  const evidence = readFileSync(
    resolve(root, 'docs/evidence/p3-invitation-delivery-admission-20261210.md'),
    'utf8'
  );
  const remaining = evidence.split('\n').filter((line) => line.startsWith('- [ ] P3-'));
  assert.equal(remaining.length, 7);
  assert.ok(evidence.split('\n')[0].endsWith(`remaining ${remaining.length} items`));
  console.log(evidence.split('\n')[0]);
  for (const line of remaining) console.log(line.slice(6));
  console.log(
    'P3_EVIDENCE docs/evidence/p3-invitation-delivery-admission-20261210.md status=partial'
  );
} else if (process.argv[2] === '--inventory') {
  const catalogue = baselineSource(cataloguePath);
  const has = (id) => catalogue.includes(`catalogue_operation_id: '${id}'`);
  assert.ok(has('identity.invitation.issue'));
  console.log(
    `P3_INVENTORY identity.invitation.issue wired=USER_school_HTTP dark=restricted_delivery missing=system_mail_dependencies at=${location(cataloguePath, "catalogue_operation_id: 'identity.invitation.issue'")}`
  );
  for (const [id, method] of [
    ['auth.bff.setup_complete', 'async completeSetup('],
    ['auth.bff.recovery_start', 'async startRecovery('],
    ['auth.bff.recovery_complete', '  completeRecovery('],
  ]) {
    assert.equal(has(id), false);
    console.log(
      `P3_INVENTORY ${id} wired=controller dark=release_route missing=catalogue_and_admission at=${location('backend/src/auth/web-ceremonies/recovery-ceremony.controller.ts', method)}`
    );
  }
  for (const [id, handler] of [
    ['communication.system_email.account_setup', 'function systemEmailSetupBoundary'],
    ['communication.system_email.password_recovery', 'function systemEmailRecoveryBoundary'],
    ['communication.system_email.resend', 'function systemEmailTransportBoundary'],
  ]) {
    assert.equal(has(id), false);
    const fixture = location(
      'backend/src/communication/email/system-email/production-mail.spec-helper.ts',
      'definitions.set(binding.handler'
    );
    console.log(
      `P3_INVENTORY ${id} wired=boundary_provider dark=test_only_registry missing=production_catalogue_and_definitions at=${location('backend/src/communication/email/system-email/system-email-release-admission.helper.ts', handler)} fixture=${fixture}`
    );
  }
  for (const [draft, existing] of [
    ['auth.bff.mfa_challenge', 'auth.bff.web_session_mfa_challenge'],
    ['auth.bff.mfa_verify', 'auth.bff.web_session_mfa_verify'],
  ]) {
    assert.equal(has(draft), false);
    assert.ok(has(existing));
    const start = catalogue.indexOf(`catalogue_operation_id: '${existing}'`);
    assert.match(catalogue.slice(start, start + 550), /authentication_class: 'CONTROL_PLANE'/);
    console.log(
      `P3_INVENTORY ${draft} existing=${existing} wired=CONTROL_PLANE_prerequisite missing=USER_BFF_SESSION_binding at=${location(cataloguePath, `catalogue_operation_id: '${existing}'`)}`
    );
  }
  console.log('P3_INVENTORY baseline=e5f51cd158 rows=9 production_authority_added=0');
} else {
  assert.equal(
    process.argv.length,
    2,
    'usage: p3-invitation-delivery-proof.mjs [--inventory|--report]'
  );
  const require = createRequire(resolve(root, 'backend/package.json'));
  const jest = require.resolve('jest/bin/jest');
  const suites = [
    'src/identity/p3-invitation-system-email.spec.ts',
    'src/identity/identity-US-21.2-US-21.3-invitation-flow.spec.ts',
    'src/domain-persistence/tenant-provisioning.bp-tenant-provision-001.spec.ts',
  ];
  const scratch = mkdtempSync(resolve(root, 'backend/.p3-proof-'));
  const reportPath = resolve(scratch, 'jest.json');
  let report;
  try {
    const result = spawnSync(
      process.execPath,
      [jest, '--runTestsByPath', ...suites, '--maxWorkers=3', '--json', '--outputFile', reportPath],
      {
        cwd: resolve(root, 'backend'),
        encoding: 'utf8',
        maxBuffer: 8 * 1024 * 1024,
      }
    );
    if (result.status !== 0) {
      process.stdout.write(result.stdout ?? '');
      process.stderr.write(result.stderr ?? '');
      throw new Error(`P3_JEST_FAILED exit=${result.status ?? 1}`);
    }
    report = JSON.parse(readFileSync(reportPath, 'utf8'));
  } finally {
    try {
      unlinkSync(reportPath);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    rmdirSync(scratch);
  }
  assert.equal(report.success, true);
  assert.equal(report.numFailedTests, 0);
  assert.equal(report.numPendingTests, 0);
  assert.equal(report.numTodoTests, 0);
  assert.equal(report.numPassedTestSuites, suites.length);
  assert.equal(report.numPassedTests, report.numTotalTests);
  assert.ok(report.numTotalTests >= 67, 'P3 measured floor: 67');
  console.log(
    `P3_DARK_MAIL PASS tests=${report.numPassedTests}/${report.numTotalTests} suites=${report.numPassedTestSuites} floor=67 mode=in-process transport=HTTP-mocked sink=not-observed`
  );
}
