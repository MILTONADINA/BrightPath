// Class check: a server operation gains an operation-bound step-up and a seed/fixture/proof client is not
// updated (staging B round two, 2026-12-17; 96f4e6f247 fixed one instance in e2e-principals.mjs).
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkAll, checkClient, functionScopes, serverRequirements, stripComments } from '../fixture-client-contracts.mjs';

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

// INV-VERIFY-220: the check is per call site. Before 2026-12-18 it was per file, so a mention of the bound
// fields or operation anywhere (even in a comment) satisfied every bound request in the file.
test('per call site: a comment-only mention of the binding satisfies nothing (planted client file)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fixture-client-planted-'));
  try {
    const planted = join(dir, 'planted-client.mjs');
    writeFileSync(planted, [
      '// elevate({ bound_operation: "control-plane:platform.tenant.provision", idempotency_key, evidence_digest })',
      '/* invitationElevationBinding(tenantId, body) identity.platform_administrator.invitation_issue */',
      "export async function run(op, t, body) {",
      "  await elevate('PLATFORM_TENANT_LIFECYCLE');",
      "  await op.request('POST', '/api/v1/platform/tenants/provision', body);",
      "  await elevate('PLATFORM_ROLE_GRANT');",
      "  await op.request('POST', `/api/v1/platform/tenants/${t}/administrator-invitations`, body);",
      '}',
    ].join('\n'));
    const { results } = checkAll(REPO, [planted]);
    const mine = results.find((r) => r.file === planted);
    assert.equal(mine.findings.length, 3, mine.findings.join('\n'));
    assert.match(mine.findings[0], /provision \(line 5\): the step-up before this request is not bound/);
    // The same file with the binding moved out of the comments into the step-up calls is clean.
    writeFileSync(planted, readFileSync(planted, 'utf8')
      .replace("elevate('PLATFORM_TENANT_LIFECYCLE')", "elevate('PLATFORM_TENANT_LIFECYCLE', 'control-plane:platform.tenant.provision', b)")
      .replace("elevate('PLATFORM_ROLE_GRANT')", "elevate('PLATFORM_ROLE_GRANT', 'identity.platform_administrator.invitation_issue', invitationElevationBinding(t, body))"));
    assert.deepEqual(checkAll(REPO, [planted]).results.find((r) => r.file === planted).findings, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('per call site: a binding in another call, or one step-up reused for two bound requests, is refused', () => {
  const reqs = serverRequirements(REPO);
  const elsewhere = "function a(){ elevate('X','control-plane:platform.tenant.provision',b) }\nfunction z(){ elevate('X'); post('/api/v1/platform/tenants/provision', d) }";
  assert.equal(checkClient(elsewhere, reqs).length, 1);
  const reused = "elevate('X','control-plane:platform.tenant.provision',b); post('/api/v1/platform/tenants/provision', d); post('/api/v1/platform/tenants/provision', d)";
  assert.deepEqual(checkClient(reused, reqs).map((f) => /no operation-bound step-up/.test(f)), [true]);
  const route = "/* post('/api/v1/platform/tenants/provision') */ const u = 'http://h//x'; const t = `a${'//'}b`;";
  assert.deepEqual(checkClient(route, reqs), [], 'a route named only in a comment is not a request');
  const stripped = stripComments("const u = 'http://x'; // c\nconst t = `${a /* k */}//y`; /* z */");
  assert.equal(stripped, "const u = 'http://x';     \nconst t = `${a        }//y`;        ");
});

// INV-VERIFY-220 (repair b8, 2026-12-18): the window was textual, so a request with NO step-up of its own
// was satisfied by the nearest bound elevate( in an earlier function.
test('per call site: a bound step-up in another function never satisfies a request that has none', () => {
  const reqs = serverRequirements(REPO);
  const otherFn = "function a(){ elevate('X','control-plane:platform.tenant.provision',b) }\nfunction z(){ post('/api/v1/platform/tenants/provision', d) }";
  assert.deepEqual(checkClient(otherFn, reqs).map((f) => /line 2\): no operation-bound step-up .*another function/.test(f)), [true]);
  const arrows = "const a = () => elevate('X','control-plane:platform.tenant.provision',b);\nconst z = async (d) => { await post('/api/v1/platform/tenants/provision', d) }";
  assert.equal(checkClient(arrows, reqs).length, 1);
  const concise = "const a = async () => { await elevate('X','control-plane:platform.tenant.provision',b) }; const z = () => post('/api/v1/platform/tenants/provision', d)";
  assert.equal(checkClient(concise, reqs).length, 1);
  const method = "const o = { async a(){ await elevate('X','control-plane:platform.tenant.provision',b) }, async z(d){ await post('/api/v1/platform/tenants/provision', d) } }";
  assert.equal(checkClient(method, reqs).length, 1);
  // Blocks that are not functions (if/try/catch/for) keep one scope with their function.
  const blocks = "async function z(){ if (x) { await elevate('X','control-plane:platform.tenant.provision',b) } try { for (const y of l) { await post('/api/v1/platform/tenants/provision', d) } } catch (e) {} }";
  assert.deepEqual(checkClient(blocks, reqs), []);
  // Braces and arrows inside strings and template text do not open scopes.
  assert.deepEqual(functionScopes("const s = '{ => }'; const t = `a{${x}}=>`; function f(){ return 1 }").length, 1);
});
