import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import {
  applyMaintenanceTransaction,
  canonicalJson,
  digest,
  inspectMaintenanceTransaction,
} from './branch-governance-maintenance.mjs';

const root = JSON.parse(fs.readFileSync('.github/branch-governance-root.json', 'utf8'));
const BASE = 'a'.repeat(40);
const DEV = 'b'.repeat(40);
const APPROVED = 'c'.repeat(40);
const ATTESTED = '6'.repeat(40);
const BASE_TREE = 'd'.repeat(40);
const POST_TREE = 'e'.repeat(40);
const ATTESTED_TREE = '7'.repeat(40);
const BEFORE = '1'.repeat(40);
const AFTER = '2'.repeat(40);
const MANIFEST_BLOB = '3'.repeat(40);
const ACTOR = { login: 'MILTONADINA', id: 106546372 };

function entry(filePath, sha) {
  return { path: filePath, mode: '100644', type: 'blob', sha };
}

function stateDigest(entries) {
  const selected = entries.filter((item) => root.protected_paths.some((prefix) => prefix.endsWith('/') ? item.path.startsWith(prefix) : item.path === prefix));
  return digest(selected.sort((a, b) => a.path === b.path ? 0 : a.path < b.path ? -1 : 1).map((item) => `${item.path}\0${item.mode}\0${item.type}\0${item.sha}\n`).join(''));
}

function ruleset() {
  return {
    id: 91,
    name: root.ruleset_name,
    target: 'branch',
    enforcement: 'active',
    source_type: 'Repository',
    source: root.repository,
    current_user_can_bypass: 'never',
    bypass_actors: [],
    conditions: { ref_name: { include: ['refs/heads/main', 'refs/heads/dev'], exclude: [] } },
    rules: [{ type: 'pull_request', parameters: { required_approving_review_count: 0 } }],
  };
}

function rulesetContract(value) {
  return {
    id: value.id, name: value.name, target: value.target,
    enforcement: value.enforcement, source_type: value.source_type,
    source: value.source, current_user_can_bypass: value.current_user_can_bypass,
    bypass_actors: value.bypass_actors,
    conditions: value.conditions, rules: value.rules,
  };
}

function makeManifest() {
  const beforeTree = [entry('AGENTS.md', BEFORE)];
  const afterTree = [entry('AGENTS.md', AFTER)];
  const attestedTree = [...afterTree, entry(root.maintenance_manifest, MANIFEST_BLOB)];
  const value = {
    schema: 'brightpath-governance-maintenance/v2',
    repository: root.repository,
    repository_id: root.repository_id,
    actor: { ...ACTOR },
    issue_number: 55,
    created_at: '2026-09-04T12:00:00.000Z',
    expires_at: '2026-09-04T12:30:00.000Z',
    branches: { main: BASE, dev: DEV },
    attestation_ref: 'governance-maintenance/20260904-root-update',
    base_sha: BASE,
    approved_commits: [APPROVED],
    changed_paths: ['AGENTS.md'],
    pre_state_sha256: stateDigest(beforeTree),
    post_state_sha256: stateDigest(afterTree),
    ruleset_id: 91,
    ruleset_sha256: digest(canonicalJson(rulesetContract(ruleset()))),
    verifier_workflow_id: 88,
    payload_sha256: '',
  };
  const payload = { ...value };
  delete payload.payload_sha256;
  value.payload_sha256 = digest(canonicalJson(payload));
  return { value, beforeTree, afterTree, attestedTree };
}

function encoded(value, sha) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return { type: 'file', encoding: 'base64', size: Buffer.byteLength(text), sha, content: Buffer.from(text).toString('base64') };
}

function fixture(mutate = () => {}) {
  const generated = makeManifest();
  const manifest = generated.value;
  const state = {
    main: BASE,
    dev: DEV,
    mainReads: 0,
    devReads: 0,
    attestationReads: 0,
    raceAfterInspection: false,
    devRaceAfterInspection: false,
    attestationRaceAfterInspection: false,
    ruleset: ruleset(),
    issue: null,
    contentCommit: {
      sha: APPROVED,
      parents: [{ sha: BASE }],
      author: { ...ACTOR },
      commit: { verification: { verified: true } },
    },
    attestationCommit: {
      sha: ATTESTED,
      parents: [{ sha: APPROVED }],
      author: { ...ACTOR },
      commit: { verification: { verified: true } },
    },
    signatures: {
      [APPROVED]: {
        oid: APPROVED,
        author: { user: { login: ACTOR.login, databaseId: ACTOR.id } },
        signature: {
          isValid: true,
          wasSignedByGitHub: true,
          signer: { login: 'web-flow', databaseId: 19864447 },
        },
      },
      [ATTESTED]: {
        oid: ATTESTED,
        author: { user: { login: ACTOR.login, databaseId: ACTOR.id } },
        signature: {
          isValid: true,
          wasSignedByGitHub: true,
          signer: { login: 'web-flow', databaseId: 19864447 },
        },
      },
    },
    trees: {
      [BASE]: { sha: BASE_TREE, truncated: false, tree: generated.beforeTree },
      [APPROVED]: { sha: POST_TREE, truncated: false, tree: generated.afterTree },
      [ATTESTED]: { sha: ATTESTED_TREE, truncated: false, tree: generated.attestedTree },
    },
    failRef: false,
    comments: [],
    writes: [],
  };
  state.issue = {
    number: manifest.issue_number,
    state: 'open',
    body: 'Plan and independently review the bounded governance-root maintenance transaction.',
    user: { ...ACTOR },
    author_association: 'OWNER',
    created_at: '2026-09-04T12:00:00.000Z',
    updated_at: '2026-09-04T12:01:00.000Z',
  };
  state.comments = [{
    id: 991,
    body: `BRIGHTPATH-GOVERNANCE-MAINTENANCE/v2\nManifest SHA-256: ${manifest.payload_sha256}\nManifest Git blob: ${MANIFEST_BLOB}\nApproved commit: ${APPROVED}\nAttestation ref: ${manifest.attestation_ref}\nAttestation commit: ${ATTESTED}\nBase commit: ${BASE}`,
    issue_url: `https://api.github.com/repos/${root.repository}/issues/${manifest.issue_number}`,
    user: { ...ACTOR },
    author_association: 'OWNER',
    created_at: '2026-09-04T12:02:00.000Z',
    updated_at: '2026-09-04T12:02:00.000Z',
  }];
  mutate(state, manifest);
  const remoteRoot = encoded(root, '4'.repeat(40));
  const remoteManifest = () => encoded(manifest, MANIFEST_BLOB);
  const api = {
    async request(route, parameters) {
      if (route === 'GET /repos/{owner}/{repo}') return { data: { id: root.repository_id, full_name: root.repository, default_branch: 'main' } };
      if (route === 'GET /user') return { data: { ...ACTOR } };
      if (route.endsWith('/branches/{branch}')) {
        if (parameters.branch === 'main') {
          state.mainReads += 1;
          const sha = state.raceAfterInspection && state.mainReads >= 2 ? 'f'.repeat(40) : state.main;
          return { data: { name: 'main', commit: { sha } } };
        }
        if (parameters.branch === manifest.attestation_ref) {
          state.attestationReads += 1;
          const sha = state.attestationRaceAfterInspection && state.attestationReads >= 2
            ? 'f'.repeat(40)
            : ATTESTED;
          return { data: { name: manifest.attestation_ref, commit: { sha } } };
        }
        state.devReads += 1;
        const sha = state.devRaceAfterInspection && state.devReads >= 2
          ? 'f'.repeat(40)
          : state.dev;
        return { data: { name: 'dev', commit: { sha } } };
      }
      if (route.endsWith('/rulesets/{ruleset_id}') && route.startsWith('GET')) return { data: structuredClone(state.ruleset) };
      if (route.endsWith('/actions/workflows/{workflow_id}') && route.startsWith('GET')) return { data: { id: 88, path: root.verifier_workflow, state: 'active' } };
      if (route.endsWith('/issues/{issue_number}')) return { data: structuredClone(state.issue) };
      if (route.endsWith('/commits/{ref}')) {
        const value = parameters.ref === APPROVED
          ? state.contentCommit
          : state.attestationCommit;
        return { data: structuredClone(value) };
      }
      if (route.endsWith('/git/trees/{tree_sha}')) return { data: structuredClone(state.trees[parameters.tree_sha]) };
      if (route.endsWith('/contents/{path}')) return { data: parameters.path === root.maintenance_manifest ? remoteManifest() : remoteRoot };
      if (route.startsWith('PUT ') && route.endsWith('/rulesets/{ruleset_id}')) {
        state.writes.push({ route, parameters: structuredClone(parameters) });
        state.ruleset.enforcement = parameters.enforcement;
        return { data: structuredClone(state.ruleset) };
      }
      if (route.endsWith('/git/refs/{ref}')) {
        state.writes.push({ route, parameters: structuredClone(parameters) });
        if (state.failRef) throw new Error('ref update failed');
        state.main = parameters.sha;
        return { data: { object: { sha: state.main } } };
      }
      if (route.endsWith('/dispatches')) {
        state.writes.push({ route, parameters: structuredClone(parameters) });
        return { data: null };
      }
      throw new Error(`unexpected request ${route}`);
    },
    async graphql(_query, variables) {
      return { repository: { object: structuredClone(state.signatures[variables.oid]) } };
    },
    async paginate(route) {
      if (route.endsWith('/issues/{issue_number}/comments')) {
        return structuredClone(state.comments);
      }
      throw new Error(`unexpected pagination ${route}`);
    },
  };
  return { state, manifest, api };
}

const NOW = new Date('2026-09-04T12:05:00.000Z');

test('signed content-addressed CAS maintenance dry-run authenticates without writes', async () => {
  const { state, manifest, api } = fixture();
  const result = await applyMaintenanceTransaction({ api, root, manifest, now: NOW, apply: false });
  assert.deepEqual(result.errors, []);
  assert.equal(result.applied, false);
  assert.deepEqual(state.writes, []);
});

for (const [label, mutate, marker] of [
  ['payload digest mismatch', (_s, m) => { m.payload_sha256 = '0'.repeat(64); }, /payload digest/],
  ['unapproved actor', (_s, m) => { m.actor.id = 9; }, /not a pinned/],
  ['expired window', (_s, m) => { m.expires_at = '2026-09-04T12:04:00.000Z'; }, /window/],
  ['wrong branch snapshot', (s) => { s.dev = 'f'.repeat(40); }, /CAS snapshot/],
  ['wrong approved parent', (s) => { s.contentCommit.parents[0].sha = DEV; }, /parent/],
  ['self-referential approved commit', (_s, m) => { m.approved_commits[0] = ATTESTED; }, /payload digest|content commit|attestation/],
  ['unverified REST signature', (s) => { s.contentCommit.commit.verification.verified = false; }, /signature/],
  ['wrong GraphQL signer', (s) => { s.signatures[APPROVED].signature.signer.databaseId = 9; }, /GitHub-signed/],
  ['attestation skips approved content', (s) => { s.attestationCommit.parents[0].sha = BASE; }, /attestation/],
  ['unsigned manifest attestation', (s) => { s.signatures[ATTESTED].signature.isValid = false; }, /attestation/],
  ['attestation changes executable bytes', (s) => { s.trees[ATTESTED].tree.push(entry('CLAUDE.md', '8'.repeat(40))); }, /attestation/],
  ['missing issue evidence', (s) => { s.comments = []; }, /issue/],
  ['edited issue evidence', (s) => { s.comments[0].updated_at = '2026-09-04T12:03:00.000Z'; }, /record comment/],
  ['wrong issue-record actor', (s) => { s.comments[0].user.id = 9; }, /record comment/],
  ['ruleset drift', (s) => { s.ruleset.enforcement = 'disabled'; }, /ruleset/],
  ['ruleset bypass capability drift', (s) => { s.ruleset.current_user_can_bypass = 'always'; }, /ruleset/],
  ['truncated base tree', (s) => { s.trees[BASE].truncated = true; }, /authenticate/],
  ['undeclared changed path', (s) => { s.trees[APPROVED].tree.push(entry('CLAUDE.md', '5'.repeat(40))); }, /changed paths|state digests/],
  ['non-governance manifest path', (_s, m) => { m.changed_paths.push('backend/src/pwn.ts'); }, /governance-protected content paths/],
]) {
  test(`maintenance rejects ${label}`, async () => {
    const { manifest, api } = fixture(mutate);
    const result = await inspectMaintenanceTransaction({ api, root, manifest, now: NOW });
    assert.match(result.errors.join(' '), marker);
  });
}

test('apply uses one non-forced ref CAS, restores the exact ruleset, then dispatches verifier', async () => {
  const { state, manifest, api } = fixture();
  const result = await applyMaintenanceTransaction({ api, root, manifest, now: NOW, apply: true });
  assert.deepEqual(result.errors, []);
  assert.equal(result.applied, true);
  assert.equal(result.restored, true);
  assert.equal(state.main, ATTESTED);
  assert.equal(state.ruleset.enforcement, 'active');
  assert.deepEqual(state.writes.map((write) => write.route), [
    'PUT /repos/{owner}/{repo}/rulesets/{ruleset_id}',
    'PATCH /repos/{owner}/{repo}/git/refs/{ref}',
    'PUT /repos/{owner}/{repo}/rulesets/{ruleset_id}',
    'POST /repos/{owner}/{repo}/dispatches',
  ]);
  assert.equal(state.writes[1].parameters.force, false);
  assert.deepEqual(state.writes[3].parameters, {
    owner: 'MILTONADINA',
    repo: 'BrightPath',
    event_type: 'branch_governance_verify',
    client_payload: { approved_commit: ATTESTED },
  });
});

test('CAS race prevents ref update and still restores ruleset', async () => {
  const { state, manifest, api } = fixture((value) => { value.raceAfterInspection = true; });
  await assert.rejects(() => applyMaintenanceTransaction({ api, root, manifest, now: NOW, apply: true }), /CAS aborted/);
  assert.equal(state.ruleset.enforcement, 'active');
  assert.equal(state.writes.some((write) => write.route.includes('/git/refs/')), false);
});

test('dev CAS race prevents ref update and still restores ruleset', async () => {
  const { state, manifest, api } = fixture((value) => { value.devRaceAfterInspection = true; });
  await assert.rejects(() => applyMaintenanceTransaction({ api, root, manifest, now: NOW, apply: true }), /CAS aborted/);
  assert.equal(state.ruleset.enforcement, 'active');
  assert.equal(state.writes.some((write) => write.route.includes('/git/refs/')), false);
});

test('attestation-ref CAS race prevents ref update and still restores ruleset', async () => {
  const { state, manifest, api } = fixture((value) => { value.attestationRaceAfterInspection = true; });
  await assert.rejects(() => applyMaintenanceTransaction({ api, root, manifest, now: NOW, apply: true }), /CAS aborted/);
  assert.equal(state.ruleset.enforcement, 'active');
  assert.equal(state.writes.some((write) => write.route.includes('/git/refs/')), false);
});

test('failed ref write still restores ruleset in finally', async () => {
  const { state, manifest, api } = fixture((value) => { value.failRef = true; });
  await assert.rejects(() => applyMaintenanceTransaction({ api, root, manifest, now: NOW, apply: true }), /ref update failed/);
  assert.equal(state.ruleset.enforcement, 'active');
  assert.equal(state.writes.at(-1).route, 'PUT /repos/{owner}/{repo}/rulesets/{ruleset_id}');
});
