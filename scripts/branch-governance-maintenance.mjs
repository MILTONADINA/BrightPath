#!/usr/bin/env node

/**
 * Fail-closed root-of-trust maintenance transaction.
 *
 * Dry-run is the default. `--apply` additionally requires the literal
 * BRANCH_GOVERNANCE_APPLY=I_ACKNOWLEDGE_LIVE_WRITE environment interlock.
 * The command never imports or executes the approved commit. It authenticates
 * inert Git/API objects, temporarily disables the exact current ruleset,
 * performs one non-forced compare-and-swap ref update, and restores that exact
 * ruleset in a finally block before sending the verifier's default-branch-only
 * repository-dispatch event.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import process from 'node:process';

const ROOT_PATH = '.github/branch-governance-root.json';
const ROOT_KEYS = [
  'schema', 'repository', 'repository_id', 'maintainers', 'branches',
  'maintenance_manifest', 'protected_paths', 'max_ttl_seconds', 'ruleset_name',
  'verifier_workflow', 'governance_environment', 'governance_secret',
  'pr_attestation', 'approved_privileged_actions',
];
const MANIFEST_KEYS = [
  'schema', 'repository', 'repository_id', 'actor', 'issue_number', 'created_at',
  'expires_at', 'branches', 'attestation_ref', 'base_sha', 'approved_commits', 'changed_paths',
  'pre_state_sha256', 'post_state_sha256', 'ruleset_id', 'ruleset_sha256',
  'verifier_workflow_id', 'payload_sha256',
];
const SHA1 = /^[0-9a-f]{40}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const WEB_FLOW = { login: 'web-flow', id: 19864447 };

export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export function digest(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function exactKeys(value, expected) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === expected.length &&
    Object.keys(value).sort().every((key, index) => key === [...expected].sort()[index]);
}

function payloadDigest(manifest) {
  const payload = { ...manifest };
  delete payload.payload_sha256;
  return digest(canonicalJson(payload));
}

function pathProtected(filePath, roots) {
  return roots.some((root) => root.endsWith('/') ? filePath.startsWith(root) : filePath === root);
}

function treeFiles(tree) {
  if (!SHA1.test(tree?.sha ?? '') || tree?.truncated !== false || !Array.isArray(tree?.tree)) {
    throw new Error('recursive Git tree is missing or truncated');
  }
  return new Map(tree.tree.filter((item) => item?.type === 'blob' && typeof item?.path === 'string' && SHA1.test(item?.sha ?? ''))
    .map((item) => [item.path, { path: item.path, mode: item.mode, type: item.type, sha: item.sha }]));
}

function protectedStateDigest(tree, protectedPaths) {
  const files = [...treeFiles(tree).values()].filter((item) => pathProtected(item.path, protectedPaths));
  return digest(files.sort((a, b) => a.path === b.path ? 0 : a.path < b.path ? -1 : 1).map((item) => `${item.path}\0${item.mode}\0${item.type}\0${item.sha}\n`).join(''));
}

function changedPaths(before, after) {
  const left = treeFiles(before);
  const right = treeFiles(after);
  return [...new Set([...left.keys(), ...right.keys()])].sort().filter((filePath) => canonicalJson(left.get(filePath) ?? null) !== canonicalJson(right.get(filePath) ?? null));
}

function rulesetContract(ruleset) {
  return {
    id: ruleset?.id,
    name: ruleset?.name,
    target: ruleset?.target,
    enforcement: ruleset?.enforcement,
    source_type: ruleset?.source_type,
    source: ruleset?.source,
    current_user_can_bypass: ruleset?.current_user_can_bypass,
    bypass_actors: ruleset?.bypass_actors,
    conditions: ruleset?.conditions,
    rules: ruleset?.rules,
  };
}

function rulesetUpdate(ruleset, enforcement = ruleset?.enforcement) {
  return {
    name: ruleset?.name,
    target: ruleset?.target,
    enforcement,
    bypass_actors: ruleset?.bypass_actors,
    conditions: ruleset?.conditions,
    rules: ruleset?.rules,
  };
}

async function data(api, route, parameters) {
  return (await api.request(route, parameters))?.data;
}

async function paginated(api, route, parameters) {
  if (typeof api.paginate === 'function') return api.paginate(route, parameters);
  const value = await data(api, route, parameters);
  if (!Array.isArray(value)) throw new Error(`pagination shape changed for ${route}`);
  return value;
}

function decodeFile(file, label) {
  if (file?.type !== 'file' || file?.encoding !== 'base64' || typeof file?.content !== 'string' || !SHA1.test(file?.sha ?? '') || !Number.isInteger(file?.size)) {
    throw new Error(`${label} is not a complete content-addressed file`);
  }
  const bytes = Buffer.from(file.content.replace(/\s/g, ''), 'base64');
  if (bytes.length !== file.size) throw new Error(`${label} size mismatch`);
  return { text: bytes.toString('utf8'), blobSha: file.sha };
}

export async function inspectMaintenanceTransaction({ api, root, manifest, now = new Date() }) {
  const errors = [];
  if (!exactKeys(root, ROOT_KEYS) || root.schema !== 'brightpath-governance-root/v1') {
    return { errors: ['Trusted governance root schema is not exact.'] };
  }
  if (!exactKeys(manifest, MANIFEST_KEYS) || manifest.schema !== 'brightpath-governance-maintenance/v2') {
    return { errors: ['Maintenance manifest schema is not exact.'] };
  }
  if (manifest.repository !== root.repository || manifest.repository_id !== root.repository_id) errors.push('Manifest repository identity does not match the trusted root.');
  if (!SHA256.test(manifest.payload_sha256 ?? '') || payloadDigest(manifest) !== manifest.payload_sha256) errors.push('Manifest payload digest is not content-addressed correctly.');
  if (!root.maintainers.some((actor) => canonicalJson(actor) === canonicalJson(manifest.actor))) errors.push('Manifest actor is not a pinned governance maintainer.');
  if (!Number.isSafeInteger(manifest.issue_number) || manifest.issue_number <= 0) errors.push('Manifest issue_number is invalid.');
  const created = Date.parse(manifest.created_at);
  const expires = Date.parse(manifest.expires_at);
  const nowTime = now.getTime();
  if (!Number.isFinite(created) || !Number.isFinite(expires) || created > nowTime || expires <= nowTime || expires - created > root.max_ttl_seconds * 1000) errors.push('Maintenance window is invalid, expired, future-dated, or too long.');
  if (!SHA1.test(manifest.base_sha ?? '') || !Array.isArray(manifest.approved_commits) || manifest.approved_commits.length !== 1 || !SHA1.test(manifest.approved_commits[0] ?? '')) errors.push('Manifest must bind one base SHA and one approved commit SHA.');
  if (!exactKeys(manifest.branches, ['main', 'dev']) || !SHA1.test(manifest.branches?.main ?? '') || !SHA1.test(manifest.branches?.dev ?? '') || manifest.branches.main !== manifest.base_sha) errors.push('Manifest branch CAS snapshot is invalid.');
  if (!/^governance-maintenance\/[a-z0-9][a-z0-9._-]{7,80}$/.test(manifest.attestation_ref ?? '')) errors.push('Manifest attestation_ref must identify one canonical short-lived branch.');
  if (!Array.isArray(manifest.changed_paths) || manifest.changed_paths.length < 1 || new Set(manifest.changed_paths).size !== manifest.changed_paths.length || manifest.changed_paths.some((filePath) => typeof filePath !== 'string' || filePath === root.maintenance_manifest || !pathProtected(filePath, root.protected_paths))) errors.push('Manifest changed_paths must be unique governance-protected content paths and exclude its attestation file.');
  if (!SHA256.test(manifest.pre_state_sha256 ?? '') || !SHA256.test(manifest.post_state_sha256 ?? '') || !SHA256.test(manifest.ruleset_sha256 ?? '')) errors.push('Manifest state digests are invalid.');

  const owner = root.repository.split('/')[0];
  const repo = root.repository.split('/')[1];
  let snapshot = null;
  try {
    const [
      repository, actor, main, dev, attestationBranch, ruleset, workflow,
      issue, issueComments, contentCommit, attestationCommit, baseTree, postTree, remoteRoot,
      remoteManifest,
    ] = await Promise.all([
      data(api, 'GET /repos/{owner}/{repo}', { owner, repo }),
      data(api, 'GET /user', {}),
      data(api, 'GET /repos/{owner}/{repo}/branches/{branch}', { owner, repo, branch: 'main' }),
      data(api, 'GET /repos/{owner}/{repo}/branches/{branch}', { owner, repo, branch: 'dev' }),
      data(api, 'GET /repos/{owner}/{repo}/branches/{branch}', { owner, repo, branch: manifest.attestation_ref }),
      data(api, 'GET /repos/{owner}/{repo}/rulesets/{ruleset_id}', { owner, repo, ruleset_id: manifest.ruleset_id }),
      data(api, 'GET /repos/{owner}/{repo}/actions/workflows/{workflow_id}', { owner, repo, workflow_id: manifest.verifier_workflow_id }),
      data(api, 'GET /repos/{owner}/{repo}/issues/{issue_number}', { owner, repo, issue_number: manifest.issue_number }),
      paginated(api, 'GET /repos/{owner}/{repo}/issues/{issue_number}/comments', { owner, repo, issue_number: manifest.issue_number, per_page: 100 }),
      data(api, 'GET /repos/{owner}/{repo}/commits/{ref}', { owner, repo, ref: manifest.approved_commits[0] }),
      data(api, 'GET /repos/{owner}/{repo}/commits/{ref}', { owner, repo, ref: manifest.attestation_ref }),
      data(api, 'GET /repos/{owner}/{repo}/git/trees/{tree_sha}', { owner, repo, tree_sha: manifest.base_sha, recursive: 1 }),
      data(api, 'GET /repos/{owner}/{repo}/git/trees/{tree_sha}', { owner, repo, tree_sha: manifest.approved_commits[0], recursive: 1 }),
      data(api, 'GET /repos/{owner}/{repo}/contents/{path}', { owner, repo, path: ROOT_PATH, ref: manifest.base_sha }),
      data(api, 'GET /repos/{owner}/{repo}/contents/{path}', { owner, repo, path: root.maintenance_manifest, ref: manifest.attestation_ref }),
    ]);
    const attestationSha = attestationCommit?.sha;
    const [attestationTree, contentGraph, attestationGraph] = await Promise.all([
      data(api, 'GET /repos/{owner}/{repo}/git/trees/{tree_sha}', {
        owner, repo, tree_sha: attestationSha, recursive: 1,
      }),
      api.graphql(
        `query($owner:String!,$name:String!,$oid:GitObjectID!){repository(owner:$owner,name:$name){object(oid:$oid){... on Commit{oid author{user{login databaseId}} signature{isValid wasSignedByGitHub signer{login databaseId}}}}}}`,
        { owner, name: repo, oid: manifest.approved_commits[0] },
      ),
      api.graphql(
        `query($owner:String!,$name:String!,$oid:GitObjectID!){repository(owner:$owner,name:$name){object(oid:$oid){... on Commit{oid author{user{login databaseId}} signature{isValid wasSignedByGitHub signer{login databaseId}}}}}}`,
        { owner, name: repo, oid: attestationSha },
      ),
    ]);
    snapshot = { owner, repo, ruleset, attestationSha };
    if (repository?.id !== root.repository_id || repository?.full_name !== root.repository || repository?.default_branch !== 'main') errors.push('Live repository identity/default branch differs from the trusted root.');
    if (actor?.login !== manifest.actor.login || actor?.id !== manifest.actor.id) errors.push('Authenticated maintenance actor differs from the signed manifest.');
    if (main?.commit?.sha !== manifest.branches.main || dev?.commit?.sha !== manifest.branches.dev) errors.push('Branch CAS snapshot changed before maintenance.');
    if (attestationBranch?.name !== manifest.attestation_ref || attestationBranch?.commit?.sha !== attestationSha || !SHA1.test(attestationSha ?? '')) errors.push('Attestation branch does not resolve to one immutable manifest commit.');
    if (ruleset?.id !== manifest.ruleset_id || ruleset?.name !== root.ruleset_name || ruleset?.enforcement !== 'active' || digest(canonicalJson(rulesetContract(ruleset))) !== manifest.ruleset_sha256) errors.push('Live canonical ruleset does not match the manifest pre/restoration digest.');
    if (workflow?.id !== manifest.verifier_workflow_id || workflow?.path !== root.verifier_workflow || workflow?.state !== 'active') errors.push('Verifier workflow identity/state is not canonical.');
    const rootFile = decodeFile(remoteRoot, 'trusted root manifest');
    if (canonicalJson(JSON.parse(rootFile.text)) !== canonicalJson(root)) errors.push('Local trusted root differs from the base commit.');
    const manifestFile = decodeFile(remoteManifest, 'maintenance manifest');
    if (canonicalJson(JSON.parse(manifestFile.text)) !== canonicalJson(manifest)) errors.push('Local maintenance manifest differs from the signed attestation commit.');
    const expectedRecordBody = [
      'BRIGHTPATH-GOVERNANCE-MAINTENANCE/v2',
      `Manifest SHA-256: ${manifest.payload_sha256}`,
      `Manifest Git blob: ${manifestFile.blobSha}`,
      `Approved commit: ${manifest.approved_commits[0]}`,
      `Attestation ref: ${manifest.attestation_ref}`,
      `Attestation commit: ${attestationSha}`,
      `Base commit: ${manifest.base_sha}`,
    ].join('\n');
    if (issue?.state !== 'open' || issue?.number !== manifest.issue_number || issue?.user?.login !== manifest.actor.login || issue?.user?.id !== manifest.actor.id || issue?.author_association !== 'OWNER') errors.push('Governance planning issue is not open and owned by the pinned actor.');
    const recordComments = Array.isArray(issueComments) ? issueComments.filter(
      (comment) => comment?.body === expectedRecordBody &&
        comment?.issue_url === `https://api.github.com/repos/${root.repository}/issues/${manifest.issue_number}` &&
        comment?.user?.login === manifest.actor.login &&
        comment?.user?.id === manifest.actor.id &&
        comment?.author_association === 'OWNER' &&
        comment?.created_at === comment?.updated_at,
    ) : [];
    if (recordComments.length !== 1) errors.push('Governance issue lacks exactly one unedited pinned-actor manifest/blob/base/content/attestation record comment.');
    if (contentCommit?.sha !== manifest.approved_commits[0] || !Array.isArray(contentCommit?.parents) || contentCommit.parents.length !== 1 || contentCommit.parents[0]?.sha !== manifest.base_sha || contentCommit?.author?.login !== manifest.actor.login || contentCommit?.author?.id !== manifest.actor.id || contentCommit?.commit?.verification?.verified !== true) errors.push('Approved content commit REST identity, parent, author, or signature is invalid.');
    if (attestationCommit?.sha !== attestationSha || !Array.isArray(attestationCommit?.parents) || attestationCommit.parents.length !== 1 || attestationCommit.parents[0]?.sha !== manifest.approved_commits[0] || attestationCommit?.author?.login !== manifest.actor.login || attestationCommit?.author?.id !== manifest.actor.id || attestationCommit?.commit?.verification?.verified !== true) errors.push('Signed manifest attestation commit identity, parent, author, or signature is invalid.');
    for (const [label, sha, graph] of [
      ['Approved content commit', manifest.approved_commits[0], contentGraph],
      ['Signed manifest attestation commit', attestationSha, attestationGraph],
    ]) {
      const signed = graph?.repository?.object;
      if (signed?.oid !== sha || signed?.author?.user?.login !== manifest.actor.login || signed?.author?.user?.databaseId !== manifest.actor.id || signed?.signature?.isValid !== true || signed?.signature?.wasSignedByGitHub !== true || signed?.signature?.signer?.login !== WEB_FLOW.login || signed?.signature?.signer?.databaseId !== WEB_FLOW.id) errors.push(`${label} is not validly GitHub-signed for the pinned maintainer.`);
    }
    const actualChanges = changedPaths(baseTree, postTree);
    if (canonicalJson(actualChanges) !== canonicalJson([...manifest.changed_paths].sort())) errors.push('Approved content commit changed paths differ from the manifest.');
    if (canonicalJson(changedPaths(postTree, attestationTree)) !== canonicalJson([root.maintenance_manifest])) errors.push('Signed attestation commit must change only the maintenance manifest.');
    if (protectedStateDigest(baseTree, root.protected_paths) !== manifest.pre_state_sha256 || protectedStateDigest(postTree, root.protected_paths) !== manifest.post_state_sha256 || protectedStateDigest(attestationTree, root.protected_paths) !== manifest.post_state_sha256) errors.push('Protected pre/post/attestation tree state digests differ from the manifest.');
  } catch (error) {
    errors.push(`Could not authenticate maintenance transaction (${error.message}).`);
  }
  return { errors, snapshot };
}

export async function applyMaintenanceTransaction({ api, root, manifest, now = new Date(), apply = false }) {
  const inspection = await inspectMaintenanceTransaction({ api, root, manifest, now });
  if (inspection.errors.length > 0 || !apply) return { ...inspection, applied: false, restored: false };
  const { owner, repo, ruleset, attestationSha } = inspection.snapshot;
  let restored = false;
  try {
    await api.request('PUT /repos/{owner}/{repo}/rulesets/{ruleset_id}', {
      owner, repo, ruleset_id: manifest.ruleset_id,
      ...rulesetUpdate(ruleset, 'disabled'),
    });
    const [currentMain, currentDev, currentAttestation] = await Promise.all([
      data(api, 'GET /repos/{owner}/{repo}/branches/{branch}', { owner, repo, branch: 'main' }),
      data(api, 'GET /repos/{owner}/{repo}/branches/{branch}', { owner, repo, branch: 'dev' }),
      data(api, 'GET /repos/{owner}/{repo}/branches/{branch}', { owner, repo, branch: manifest.attestation_ref }),
    ]);
    if (currentMain?.commit?.sha !== manifest.branches.main ||
        currentDev?.commit?.sha !== manifest.branches.dev ||
        currentAttestation?.commit?.sha !== attestationSha) {
      throw new Error('protected branch changed after validation; CAS aborted');
    }
    await api.request('PATCH /repos/{owner}/{repo}/git/refs/{ref}', { owner, repo, ref: 'heads/main', sha: attestationSha, force: false });
  } finally {
    await api.request('PUT /repos/{owner}/{repo}/rulesets/{ruleset_id}', {
      owner, repo, ruleset_id: manifest.ruleset_id, ...rulesetUpdate(ruleset),
    });
    restored = true;
  }
  const [main, restoredRuleset] = await Promise.all([
    data(api, 'GET /repos/{owner}/{repo}/branches/{branch}', { owner, repo, branch: 'main' }),
    data(api, 'GET /repos/{owner}/{repo}/rulesets/{ruleset_id}', { owner, repo, ruleset_id: manifest.ruleset_id }),
  ]);
  if (main?.commit?.sha !== attestationSha || digest(canonicalJson(rulesetContract(restoredRuleset))) !== manifest.ruleset_sha256) throw new Error('post-transaction branch/ruleset verification failed');
  await api.request('POST /repos/{owner}/{repo}/dispatches', {
    owner,
    repo,
    event_type: 'branch_governance_verify',
    client_payload: { approved_commit: attestationSha },
  });
  return { errors: [], applied: true, restored };
}

export class GitHubApi {
  constructor(token, apiUrl = 'https://api.github.com') {
    if (!token) throw new Error('BRANCH_GOVERNANCE_TOKEN is required');
    this.token = token;
    this.apiUrl = apiUrl.replace(/\/$/, '');
  }
  async request(route, parameters) {
    const [method, template] = route.split(' ', 2);
    const used = new Set();
    const pathname = template.replace(/\{([^}]+)\}/g, (_match, key) => { used.add(key); return encodeURIComponent(parameters[key]); });
    const body = Object.fromEntries(Object.entries(parameters).filter(([key]) => !used.has(key)));
    const response = await fetch(this.apiUrl + pathname, {
      method,
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: ['GET', 'HEAD'].includes(method) ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`GitHub API ${response.status} for ${route}`);
    return { data: response.status === 204 ? null : await response.json() };
  }
  async paginate(route, parameters) {
    const values = [];
    for (let page = 1; page <= 20; page += 1) {
      const batch = await data(this, route, { ...parameters, per_page: 100, page });
      if (!Array.isArray(batch)) throw new Error(`GitHub API pagination shape changed for ${route}`);
      values.push(...batch);
      if (batch.length < 100) return values;
    }
    throw new Error(`GitHub API pagination exceeded fail-closed limit for ${route}`);
  }
  async graphql(query, variables) {
    const response = await fetch(`${this.apiUrl}/graphql`, { method: 'POST', headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) });
    if (!response.ok) throw new Error(`GitHub GraphQL API ${response.status}`);
    const payload = await response.json();
    if (payload?.errors?.length) throw new Error(payload.errors[0].message);
    return payload.data;
  }
}

async function main(argv) {
  const apply = argv.includes('--apply');
  const manifestIndex = argv.indexOf('--manifest');
  if (manifestIndex < 0 || !argv[manifestIndex + 1] || argv.some((arg) => !['--apply', '--manifest', argv[manifestIndex + 1]].includes(arg))) {
    console.error('Usage: node scripts/branch-governance-maintenance.mjs --manifest <file> [--apply]');
    return 2;
  }
  if (apply && process.env.BRANCH_GOVERNANCE_APPLY !== 'I_ACKNOWLEDGE_LIVE_WRITE') {
    console.error('FAIL: --apply requires BRANCH_GOVERNANCE_APPLY=I_ACKNOWLEDGE_LIVE_WRITE');
    return 2;
  }
  try {
    const root = JSON.parse(fs.readFileSync(ROOT_PATH, 'utf8'));
    const manifest = JSON.parse(fs.readFileSync(argv[manifestIndex + 1], 'utf8'));
    const outcome = await applyMaintenanceTransaction({ api: new GitHubApi(process.env.BRANCH_GOVERNANCE_TOKEN), root, manifest, apply });
    if (outcome.errors.length) {
      for (const error of outcome.errors) console.error(`FAIL: ${error}`);
      return 1;
    }
    console.log(apply ? 'PASS: maintenance applied, ruleset restored, verifier dispatched' : 'PASS: dry-run transaction authenticated; no live write performed');
    return 0;
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    return 1;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = await main(process.argv.slice(2));
