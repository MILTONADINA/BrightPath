// Class check: a server operation gains an operation-bound step-up and a seed/fixture/proof client is not
// updated (staging B round two, 2026-12-17; 96f4e6f247 fixed one instance in e2e-principals.mjs).
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkAll, checkClient, serverRequirements } from '../fixture-client-contracts.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const INVITE = 'identity.platform_administrator.invitation_issue';
const SERVER_FILES = [
  'backend/src/release-authority/boot-policy-v2.helper.ts',
  'backend/src/release-authority/boot-policy-v3.helper.ts',
  'backend/src/release-authority/boot-policy-v4.helper.ts',
  'backend/src/release-catalogue/release-catalogue.entries.ts',
  'backend/src/auth/web-credentials/invitation-elevation.helper.ts',
];

function serverCopy() {
  const root = mkdtempSync(join(tmpdir(), 'fixture-client-contracts-'));
  for (const f of SERVER_FILES) cpSync(join(REPO, f), join(root, f), { recursive: true });
  return root;
}

test('the requirement set is derived from the server: every bound operation maps to its catalogued route', () => {
  const reqs = serverRequirements(REPO);
  assert.ok(reqs.length >= 8, `only ${reqs.length} bound operations derived`);
  const invite = reqs.find((r) => r.operation === INVITE);
  assert.deepEqual(invite && [invite.purpose, invite.method, invite.path, invite.sharedHelper],
    ['PLATFORM_ROLE_GRANT', 'POST', '/api/v1/platform/tenants/:tenantId/administrator-invitations', true]);
  const provision = reqs.find((r) => r.operation === 'control-plane:platform.tenant.provision');
  assert.deepEqual(provision && [provision.purpose, provision.path], ['PLATFORM_TENANT_LIFECYCLE', '/api/v1/platform/tenants/provision']);
});

test('every repository seed, practice and staging-proof client sends the bound step-up its route requires', () => {
  const { results } = checkAll(REPO);
  assert.ok(results.length >= 10, `only ${results.length} clients scanned`);
  assert.deepEqual(results.filter((r) => r.findings.length), []);
});

test('flags a purpose-only platform invitation and a hand-rolled binding; quiet on the shared helper', () => {
  const reqs = serverRequirements(REPO);
  const unbound = "await elevate(op,'PLATFORM_ROLE_GRANT'); await request('POST',`/api/v1/platform/tenants/${t}/administrator-invitations`,body);";
  assert.equal(checkClient(unbound, reqs).length, 2);
  const handRolled = "elevate({idempotency_key:k,evidence_digest:d}); post(`/platform/tenants/${t}/administrator-invitations`)";
  assert.deepEqual(checkClient(handRolled, reqs).map((f) => f.includes('invitationElevationBinding')), [true]);
  const good = "const b=invitationElevationBinding(t,body); elevate({bound_operation:'" + INVITE + "',...b}); post(`/api/v1/platform/tenants/${t}/administrator-invitations`)";
  assert.deepEqual(checkClient(good, reqs), []);
});

test('flags an unbound provisioning call; quiet when the bound operation or bound fields are sent', () => {
  const reqs = serverRequirements(REPO);
  assert.equal(checkClient("post('/api/v1/platform/tenants/provision', dto)", reqs).length, 1);
  assert.deepEqual(checkClient("elevate('PLATFORM_TENANT_LIFECYCLE','control-plane:platform.tenant.provision',b); post('/api/v1/platform/tenants/provision', dto)", reqs), []);
  assert.deepEqual(checkClient("elevate({idempotency_key:a,evidence_digest:b}); post('/api/v1/platform/tenants/provision', dto)", reqs), []);
  // A readback of a longer route (GET .../provision/:intentId) is not the bound operation.
  assert.deepEqual(checkClient("get(`/api/v1/platform/tenants/provision/${id}`)", reqs), []);
});

test('a NEW server bound operation immediately applies to existing clients; an uncatalogued one is refused', () => {
  const root = serverCopy();
  try {
    const v4 = join(root, SERVER_FILES[2]);
    writeFileSync(v4, readFileSync(v4, 'utf8').replace("'identity.platform_administrator.invitation_issue': [",
      "'control-plane:platform.tenant.subscription-activate': ['PLATFORM_TENANT_LIFECYCLE', 'FIRST_SCHOOL_AND_PROVISION_GRANT'],\n  'identity.platform_administrator.invitation_issue': ["));
    const reqs = serverRequirements(root);
    const activate = reqs.find((r) => r.operation === 'control-plane:platform.tenant.subscription-activate');
    assert.equal(activate?.path, '/api/v1/platform/tenants/:tenantId/subscriptions');
    const purposeOnly = "await elevate(op,'PLATFORM_TENANT_LIFECYCLE'); await request('POST',`/api/v1/platform/tenants/${id}/subscriptions`,body);";
    assert.equal(checkClient(purposeOnly, reqs).length, 1);
    const cat = join(root, SERVER_FILES[3]);
    writeFileSync(cat, readFileSync(cat, 'utf8').replace("catalogue_operation_id: 'platform.tenant.subscription_activate'", "catalogue_operation_id: 'platform.tenant.subscription_activate_renamed'"));
    assert.throws(() => serverRequirements(root), /has no release-catalogue binding/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
