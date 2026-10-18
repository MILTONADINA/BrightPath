/**
 * Proofs about the prepared workflows of docs/ops/pending-bound-edits/:
 *
 * (1) the target guard of the staging smoke workflow
 * (staging-smoke.yml.proposed, or .github/workflows/staging-smoke.yml once it
 * landed);
 * (2) neither prepared workflow names a repository script inside a `run:` block
 * except the one it really executes. scripts/check-spec-traceability.mjs treats
 * every scripts/ path that appears in a run block as a script the workflow
 * executes and demands that a clause cite it; a comment that merely mentioned the
 * restore tool made the three patches fail that gate when they landed together.
 *
 * About (1):
 *
 * Whoever can dispatch that workflow chooses its two URLs, and later steps send
 * the deployment-protection bypass secret and, in the activated phase, the
 * canary email and password to them. The first step therefore compares both
 * (after the exact `https://<name>.vercel.app` validation) with the two origins
 * the owner set as environment variables, before any request is made. This file
 * extracts that step's script from the workflow text and runs it with bash.
 *
 * Not wired into a gate: it tests a workflow that is not on `main` yet. When the
 * workflow lands, the same cases belong in scripts/test-deploy-smoke-workflows.py
 * under INV-VERIFY-035 (docs/ops/CLAUSE_CHECK.md says so). Mutation record:
 * docs/ops/mutation-proof/run.py (S entries).
 *
 *   node --test scripts/ops/staging-smoke-guard.test.mjs
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { join, resolve } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const REPO = resolve(HERE, '..', '..');
const LIVE = join(REPO, '.github/workflows/staging-smoke.yml');
const PROPOSED = join(REPO, 'docs/ops/pending-bound-edits/staging-smoke.yml.proposed');
const WORKFLOW = existsSync(LIVE) ? LIVE : PROPOSED;
const TEXT = readFileSync(WORKFLOW, 'utf8');

/** The `run: |` script of the step whose name starts with `stepName`. */
function stepScript(text, stepName) {
  const lines = text.split('\n');
  const at = lines.findIndex((line) => line.includes(`- name: ${stepName}`));
  assert.ok(at !== -1, `no step named "${stepName}"`);
  const runAt = lines.findIndex((line, index) => index > at && /^\s+run: \|\s*$/.test(line));
  assert.ok(runAt !== -1, 'the step has no run block');
  const indent = lines[runAt].search(/\S/);
  const script = [];
  for (let index = runAt + 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.trim() !== '' && line.search(/\S/) <= indent) break;
    script.push(line.slice(indent + 2));
  }
  return script.join('\n');
}

const GUARD = stepScript(TEXT, 'Validate the targets');
const BACKUP_LIVE = join(REPO, '.github/workflows/backup-database.yml');
const BACKUP_PROPOSED = join(REPO, 'docs/ops/pending-bound-edits/backup-database.yml.proposed');
const OWNER = { portal: 'https://bp-staging-portal.vercel.app', backend: 'https://bp-staging-backend.vercel.app' };
const COMMIT = 'a'.repeat(40);

const dirs = [];
const files = [];
function scratch() {
  const dir = mkdtempSync(join(os.tmpdir(), 'bp-smoke-guard-'));
  dirs.push(dir);
  return dir;
}
after(() => {
  for (const file of files) {
    try {
      unlinkSync(file);
    } catch {
      /* already gone */
    }
  }
  for (const dir of dirs) {
    try {
      rmdirSync(dir);
    } catch {
      /* not empty: leave it */
    }
  }
});

/** Run the guard step as the runner would: env from the job, GITHUB_ENV as a file. */
function runGuard(env) {
  const dir = scratch();
  const exported = join(dir, 'github-env');
  writeFileSync(exported, '');
  files.push(exported);
  const result = spawnSync('bash', ['-c', GUARD], {
    cwd: REPO,
    encoding: 'utf8',
    env: {
      PATH: process.env.PATH,
      GITHUB_ENV: exported,
      PHASE: 'contained',
      EXPECTED_COMMIT: COMMIT,
      PORTAL_URL_INPUT: OWNER.portal,
      BACKEND_URL_INPUT: OWNER.backend,
      STAGING_PORTAL_ORIGIN: OWNER.portal,
      STAGING_BACKEND_ORIGIN: OWNER.backend,
      ...env,
    },
  });
  // `echo "::error::..."` annotations go to stdout; keep one stream for matching
  return { status: result.status, stderr: result.stdout + result.stderr, exported: readFileSync(exported, 'utf8') };
}

test('the owner\'s two origins pass and are the only thing exported to later steps', () => {
  const result = runGuard({});
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.exported, `PORTAL=${OWNER.portal}\nBACKEND=${OWNER.backend}\n`);
});

test('the same origins pass whatever their spelling: case, trailing slash', () => {
  const portal = runGuard({ STAGING_PORTAL_ORIGIN: 'https://BP-Staging-Portal.vercel.app/', PORTAL_URL_INPUT: `${OWNER.portal}/` });
  assert.equal(portal.status, 0, portal.stderr);
  assert.equal(portal.exported, `PORTAL=${OWNER.portal}\nBACKEND=${OWNER.backend}\n`);
  const backend = runGuard({ STAGING_BACKEND_ORIGIN: 'https://BP-Staging-Backend.vercel.app/', BACKEND_URL_INPUT: `${OWNER.backend}/` });
  assert.equal(backend.status, 0, backend.stderr);
  assert.equal(backend.exported, `PORTAL=${OWNER.portal}\nBACKEND=${OWNER.backend}\n`);
});

test('a valid vercel.app origin of someone else is refused for the portal, before anything is exported', () => {
  const result = runGuard({ PORTAL_URL_INPUT: 'https://attacker-project.vercel.app' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /portal_url is not the staging portal the owner configured \(STAGING_PORTAL_ORIGIN\)\. No request was sent\./);
  assert.equal(result.exported, '', 'nothing may be exported for a refused target');
});

test('a valid vercel.app origin of someone else is refused for the backend', () => {
  const result = runGuard({ BACKEND_URL_INPUT: 'https://attacker-project.vercel.app' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /backend_url is not the staging backend the owner configured \(STAGING_BACKEND_ORIGIN\)\. No request was sent\./);
  assert.equal(result.exported, '');
});

test('swapping the two roles is refused', () => {
  const result = runGuard({ PORTAL_URL_INPUT: OWNER.backend, BACKEND_URL_INPUT: OWNER.portal });
  assert.equal(result.status, 1);
  assert.equal(result.exported, '');
});

test('a look-alike of the owner\'s host is refused', () => {
  for (const lookalike of ['https://bp-staging-portal.vercel.app.attacker.test', 'https://bp-staging-portal-2.vercel.app', 'https://xbp-staging-portal.vercel.app']) {
    const result = runGuard({ PORTAL_URL_INPUT: lookalike });
    assert.equal(result.status, 1, lookalike);
    assert.equal(result.exported, '', lookalike);
  }
});

test('an unset or empty owner variable fails closed, naming the variable', () => {
  const unset = runGuard({ STAGING_PORTAL_ORIGIN: undefined });
  assert.equal(unset.status, 1);
  assert.match(unset.stderr, /STAGING_PORTAL_ORIGIN is missing or is not an exact https:\/\/<name>\.vercel\.app origin/);
  const empty = runGuard({ STAGING_BACKEND_ORIGIN: '' });
  assert.equal(empty.status, 1);
  assert.match(empty.stderr, /STAGING_BACKEND_ORIGIN is missing or is not an exact https:\/\/<name>\.vercel\.app origin/);
  assert.equal(unset.exported + empty.exported, '');
});

test('a malformed owner variable fails closed, for each of the two', () => {
  for (const bad of ['http://bp-staging-portal.vercel.app', 'https://bp-staging-portal.vercel.app/path', 'https://bp-staging-portal.example.com', 'not a url']) {
    const portal = runGuard({ STAGING_PORTAL_ORIGIN: bad });
    assert.equal(portal.status, 1, bad);
    assert.match(portal.stderr, /STAGING_PORTAL_ORIGIN is missing or is not an exact/, bad);
    const backend = runGuard({ STAGING_BACKEND_ORIGIN: bad });
    assert.equal(backend.status, 1, bad);
    assert.match(backend.stderr, /STAGING_BACKEND_ORIGIN is missing or is not an exact/, bad);
  }
});

test('the existing checks still hold: the same deployment twice, a short commit, a path in the URL', () => {
  const same = runGuard({ PORTAL_URL_INPUT: OWNER.backend, STAGING_PORTAL_ORIGIN: OWNER.backend });
  assert.equal(same.status, 1);
  assert.match(same.stderr, /must be different deployments/);
  assert.equal(runGuard({ EXPECTED_COMMIT: 'abc123' }).status, 1);
  assert.equal(runGuard({ PORTAL_URL_INPUT: `${OWNER.portal}/login` }).status, 1);
});

test('no secret is exposed to the guard step or to the whole job, and nothing is sent before the guard', () => {
  const beforeSteps = TEXT.slice(0, TEXT.indexOf('    steps:'));
  assert.doesNotMatch(beforeSteps, /secrets\./, 'a secret is exposed at job level, so to every step');
  const lines = TEXT.split('\n');
  const guardAt = lines.findIndex((line) => line.includes('- name: Validate the targets'));
  const nextStepAt = lines.findIndex((line, index) => index > guardAt && /^\s+- name: /.test(line));
  const guardStep = lines.slice(guardAt, nextStepAt).join('\n');
  assert.doesNotMatch(guardStep, /secrets\./);
  assert.doesNotMatch(guardStep, /\bcurl\b/);
  const firstRequest = TEXT.indexOf('curl --silent');
  assert.ok(firstRequest > TEXT.indexOf('- name: Validate the targets'), 'a request is made before the guard step');
  // every secret appears only in the step that sends it
  for (const secret of ['STAGING_PROTECTION_BYPASS', 'STAGING_CANARY_EMAIL', 'STAGING_CANARY_PASSWORD']) {
    assert.ok(TEXT.includes(`secrets.${secret}`), `${secret} is not read at all`);
    for (const match of TEXT.matchAll(new RegExp(`secrets\\.${secret}`, 'g'))) {
      assert.ok(match.index > TEXT.indexOf('- name: Portal shell'), `${secret} is exposed before the first request step`);
    }
  }
  assert.equal([...TEXT.matchAll(/secrets\.STAGING_CANARY_PASSWORD/g)].length, 1, 'the canary password is exposed to exactly one step');
});

/** The `run: |` script bodies of a workflow text. */
function runBlocks(text) {
  const lines = text.split('\n');
  const blocks = [];
  for (let at = 0; at < lines.length; at += 1) {
    if (!/^\s+run: \|\s*$/.test(lines[at])) continue;
    const indent = lines[at].search(/\S/);
    const block = [];
    for (let index = at + 1; index < lines.length; index += 1) {
      if (lines[index].trim() !== '' && lines[index].search(/\S/) <= indent) break;
      block.push(lines[index]);
    }
    blocks.push(block.join('\n'));
  }
  return blocks;
}

test('the prepared workflows name no repository script in a run block except the one they execute', () => {
  const allowed = new Set(['scripts/validate-vercel-deployment-url.py']);
  const files = [WORKFLOW, BACKUP_LIVE, BACKUP_PROPOSED].filter((file, index, all) => existsSync(file) && all.indexOf(file) === index);
  assert.ok(files.length >= 2, 'both prepared workflows were found');
  let blocksSeen = 0;
  for (const file of files) {
    for (const block of runBlocks(readFileSync(file, 'utf8'))) {
      blocksSeen += 1;
      for (const path of block.match(/scripts\/[A-Za-z0-9_@./-]+\.(?:mjs|cjs|js|sh|py)/g) ?? []) {
        assert.ok(allowed.has(path), `${file} names ${path} in a run block: the spec traceability gate would treat it as executed and demand a clause`);
      }
    }
  }
  assert.ok(blocksSeen >= 8, `the run-block extraction found only ${blocksSeen} blocks`);
});
