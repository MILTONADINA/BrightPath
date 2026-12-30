import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import {
  APPROVAL_RECORD,
  OPERATION_CATALOGUE,
  channelMain,
  verifyChannelPolicy,
} from './verify-session-custody-claims.mjs';
import { CREDENTIAL_AUTHORITY_HELPER, REPO_ROOT } from './session-custody-ts-helper.mjs';

const OP_A = 'backend:GET /api/v1/students';
const OP_B = 'backend:POST /api/v1/attendance';

function repo({ approval, admission, catalogue = [OP_A, OP_B] } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'custody-channels-'));
  const write = (rel, body) => {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), typeof body === 'string' ? body : JSON.stringify(body));
  };
  write('docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md', '### INV-SEC-021 — x\n');
  mkdirSync(path.join(root, 'docs/architecture/ADR'), { recursive: true });
  // INV-VERIFY-010: gatherRegistry fails closed on an absent evidence
  // directory, so the fixture must declare the threat-model tree it expects
  // to have been read (as verify-session-custody-claims.test.mjs already does).
  mkdirSync(path.join(root, 'docs/security/threat-models'), { recursive: true });
  write(OPERATION_CATALOGUE, { schema: 'brightpath.operation-catalogue.v1', operations: catalogue.map((id) => ({ id })) });
  if (approval !== undefined) write(APPROVAL_RECORD, approval);
  if (admission !== undefined) write('admission.json', admission);
  return root;
}

async function withRepo(opts, fn) {
  const root = repo(opts);
  try {
    return await fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const portalV1 = (operations) => ({ profile_id: 'FIRST_SCHOOL_PORTAL_V1', operations });
const io = () => {
  const lines = [];
  return { lines, io: { log: (l) => lines.push(l), error: (l) => lines.push(l) } };
};

test('FR-003 every FIRST_SCHOOL_PORTAL_V1 operation naming BFF_SESSION only passes', async () => {
  await withRepo(
    {
      admission: portalV1([
        { catalogue_operation_id: OP_A, credential_channels: ['BFF_SESSION'], enabled: true },
        { catalogue_operation_id: OP_B, credential_channels: ['BFF_SESSION'], enabled: true },
      ]),
    },
    async (root) => {
      const r = await verifyChannelPolicy(root, ['admission.json'], false);
      assert.equal(r.ok, true);
      assert.equal(r.admittedOperations, 2);
      assert.equal(r.portalV1ManifestPresent, true);
    },
  );
});

test('FR-003 a portal V1 operation with a Bearer-class or second channel fails', async () => {
  await withRepo(
    {
      admission: portalV1([
        { catalogue_operation_id: OP_A, credential_channels: ['BEARER'], enabled: true },
        { catalogue_operation_id: OP_B, credential_channels: ['BFF_SESSION', 'NATIVE_BEARER'], enabled: false },
      ]),
    },
    async (root) => {
      const r = await verifyChannelPolicy(root, ['admission.json'], false);
      assert.equal(r.ok, false);
      assert.deepEqual(
        r.violations.map((v) => [v.subject, v.reason]),
        [
          [OP_A, 'portal_v1_non_bff_channel'],
          [OP_A, 'bearer_before_custody_accepted'],
          [OP_B, 'portal_v1_non_bff_channel'],
        ],
      );
    },
  );
});

test('FR-003 a missing channel fails, whatever the profile', async () => {
  await withRepo(
    {
      admission: { profile_id: 'SOME_OTHER_PROFILE', operations: [{ catalogue_operation_id: OP_A, enabled: true }] },
    },
    async (root) => {
      const r = await verifyChannelPolicy(root, ['admission.json'], false);
      assert.deepEqual(r.violations, [{ subject: OP_A, reason: 'no_channel' }]);
    },
  );
});

test('FR-003 an enabled Bearer-class operation stays disabled while no accepted custody claim exists', async () => {
  const admission = {
    profile_id: 'NATIVE_V1',
    operations: [{ catalogue_operation_id: OP_A, credential_channels: ['NATIVE_BEARER'], enabled: true }],
  };
  await withRepo({ admission }, async (root) => {
    const blocked = await verifyChannelPolicy(root, ['admission.json'], false);
    assert.deepEqual(blocked.violations, [{ subject: OP_A, reason: 'bearer_before_custody_accepted' }]);
    const accepted = await verifyChannelPolicy(root, ['admission.json'], true);
    assert.equal(accepted.ok, true);
  });
});

test('FR-003 an approved native release record fails while custody is not accepted', async () => {
  await withRepo(
    { approval: { status: 'approved', session_custody_adr_status: 'proposed', session_custody_adr: 'ADR-012' } },
    async (root) => {
      const r = await verifyChannelPolicy(root, [], false);
      assert.equal(r.nativeReleaseEnabled, true);
      assert.deepEqual(r.violations, [{ subject: APPROVAL_RECORD, reason: 'native_release_before_custody_accepted' }]);
      const { io: sink, lines } = io();
      assert.equal(await channelMain(['--root', root], sink), 1);
      assert.ok(lines.some((l) => l.includes('native_release_before_custody_accepted')));
    },
  );
});

test('FR-003 with no admission manifest nothing is admitted (deny by default) and the report says so', async () => {
  await withRepo({}, async (root) => {
    const r = await verifyChannelPolicy(root, [], false);
    assert.equal(r.ok, true);
    assert.equal(r.admittedOperations, 0);
    assert.equal(r.nativeReleaseEnabled, false);
    const { io: sink, lines } = io();
    assert.equal(await channelMain(['--root', root], sink), 0);
    assert.ok(lines.some((l) => l.includes('deny by default')));
  });
});

test('FR-003 an admitted id absent from the operation catalogue fails closed', async () => {
  await withRepo(
    {
      catalogue: [OP_B],
      admission: portalV1([{ catalogue_operation_id: OP_A, credential_channels: ['BFF_SESSION'], enabled: true }]),
    },
    async (root) => {
      const r = await verifyChannelPolicy(root, ['admission.json'], false);
      assert.deepEqual(r.violations, [{ subject: OP_A, reason: 'unknown_operation' }]);
    },
  );
});

test('FR-003 a malformed admission manifest fails closed', async () => {
  await withRepo({ admission: { operations: [] } }, async (root) => {
    const { io: sink, lines } = io();
    assert.equal(await channelMain(['--root', root, '--admission', 'admission.json'], sink), 1);
    assert.ok(lines.some((l) => l.includes('CUSTODY_INPUT_UNREADABLE')));
  });
});

test('FR-003 the verifier holds no copied policy: the verdict comes from credential-authority.helper.ts', () => {
  const verifier = readFileSync(path.join(REPO_ROOT, 'scripts/verify-session-custody-claims.mjs'), 'utf8');
  assert.match(verifier, /helper\.evaluateCredentialChannelPolicy\(/);
  assert.doesNotMatch(verifier, /portal_v1_non_bff_channel|bearer_before_custody_accepted/);
  const helper = readFileSync(path.join(REPO_ROOT, CREDENTIAL_AUTHORITY_HELPER), 'utf8');
  assert.match(helper, /export function evaluateCredentialChannelPolicy/);
});
