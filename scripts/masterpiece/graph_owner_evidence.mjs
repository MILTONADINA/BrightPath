/** Fixed, read-only owner evidence. A retained result never substitutes for live replay. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const WORKFLOW_SHA256 = '0c41403961b3216d546dd53c4049463e2c7d64d09e6809cb1fcb94ad30f0426d';
export const LAUNCHER_PATHS = Object.freeze([
  'scripts/masterpiece/control_plane.py', 'scripts/masterpiece/run-round.sh',
]);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const REPOSITORY = Object.freeze({ owner: 'MILTONADINA', repo: 'BrightPath' });
const MAX_BYTES = 16 * 1024 * 1024;
const MAX_REQUESTS = 4096;
const FIXED_ROUTES = new Set([
  'GET /repos/{owner}/{repo}',
  'GET /repos/{owner}/{repo}/contents/{path}',
  'GET /repos/{owner}/{repo}/actions/variables/{name}',
  'GET /repos/{owner}/{repo}/branches/{branch}',
  'GET /repos/{owner}/{repo}/pulls/{pull_number}',
  'GET /repos/{owner}/{repo}/commits/{ref}',
]);
const canonical = value => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  if (value === undefined || (typeof value === 'number' && !Number.isFinite(value))) throw new Error('noncanonical owner evidence');
  return JSON.stringify(value);
};
export const digest = value => crypto.createHash('sha256').update(typeof value === 'string' || Buffer.isBuffer(value) ? value : canonical(value)).digest('hex');
const same = (a, b) => canonical(a) === canonical(b);
function exact(value, fields, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !same(Object.keys(value).sort(), [...fields].sort())) throw new Error(`invalid ${label} fields`);
}
function writeNew(filename, value) {
  const bytes = Buffer.from(`${canonical(value)}\n`);
  if (bytes.length > MAX_BYTES) throw new Error('owner evidence exceeds retained byte bound');
  const fd = fs.openSync(filename, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600);
  try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}
function readFile(filename) {
  const fd = fs.openSync(filename, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const before = fs.fstatSync(fd);
    if (!before.isFile() || before.nlink !== 1 || before.size > MAX_BYTES) throw new Error('unsafe owner evidence file');
    const bytes = fs.readFileSync(fd);
    const after = fs.fstatSync(fd);
    if (bytes.length > MAX_BYTES || ['dev', 'ino', 'size', 'mtimeMs', 'ctimeMs', 'mode'].some(k => before[k] !== after[k])) throw new Error('owner evidence input changed');
    return bytes;
  } finally { fs.closeSync(fd); }
}

export function verifierPrefix(bytes) {
  if (digest(bytes) !== WORKFLOW_SHA256) throw new Error('trusted default-main workflow bytes differ from reviewed verifier');
  const text = bytes.toString('utf8');
  const marker = '          script: |\n';
  if (text.split(marker).length !== 2 || text.split('const issueTitle =').length !== 2) throw new Error('trusted verifier extraction boundary changed');
  const script = text.split(marker)[1].split('\n').map(line => {
    if (!line.trim()) return '';
    if (!line.startsWith('            ')) throw new Error('trusted literal verifier indentation changed');
    return line.slice(12);
  }).join('\n');
  const prefix = script.slice(0, script.indexOf('const issueTitle ='));
  return `${prefix}\nreturn {problems, branch_heads:Object.fromEntries(branchHeads), expected_approvals:expectedApprovals};`;
}

/** Only the fixed verifier's literal GET routes are admitted. Never export a write facade. */
export function readOnlyFacade({ token, transcript, routes, fetchImpl = fetch }) {
  const allowed = new Set([...FIXED_ROUTES, ...routes]);
  const request = async (route, parameters = {}) => {
    if (typeof route !== 'string' || !route.startsWith('GET /') || !allowed.has(route)) throw new Error('owner observer permits only registered GitHub GET routes');
    if (parameters.owner !== undefined && parameters.owner !== REPOSITORY.owner || parameters.repo !== undefined && parameters.repo !== REPOSITORY.repo || parameters.repository_id !== undefined && parameters.repository_id !== 1067021582) throw new Error('owner observer repository substitution');
    if (transcript.length >= MAX_REQUESTS) throw new Error('owner observer complete request inventory exceeds bound');
    const used = new Set();
    const pathname = route.slice(4).replace(/\{([^}]+)\}/g, (_m, key) => {
      used.add(key);
      if (!Object.hasOwn(parameters, key) || !['string', 'number'].includes(typeof parameters[key])) throw new Error('missing fixed route parameter');
      return encodeURIComponent(parameters[key]);
    });
    const url = new URL(`https://api.github.com${pathname}`);
    for (const [key, value] of Object.entries(parameters)) {
      if (!used.has(key) && value !== undefined) {
        if (!['string', 'number', 'boolean'].includes(typeof value)) throw new Error('invalid GET query');
        url.searchParams.set(key, String(value));
      }
    }
    const observed = { route, parameters: structuredClone(parameters), status: null, body_sha256: null };
    transcript.push(observed);
    try {
      const response = await fetchImpl(url, { method: 'GET', redirect: 'error', headers: {
        Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      } });
      observed.status = response.status;
      const chunks = []; let size = 0;
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > MAX_BYTES) throw new Error('GitHub response exceeds complete body bound');
        chunks.push(chunk);
      }
      const bytes = Buffer.concat(chunks);
      // JSON canonical identity removes transport-only whitespace, never fields.
      const data = JSON.parse(bytes.toString('utf8'));
      observed.body_sha256 = digest(data);
      if (!response.ok) {
        const error = new Error(`GitHub API ${response.status} for ${route}`);
        error.status = response.status; throw error;
      }
      return { data };
    } catch (error) {
      observed.error = error.status ? `HTTP_${error.status}` : 'TRANSPORT_OR_RESPONSE_FAILURE';
      throw error;
    }
  };
  return Object.freeze({ request, paginate: async (route, parameters) => {
    const values = [];
    for (let page = 1; page <= 20; page += 1) {
      const data = (await request(route, { ...parameters, per_page: 100, page })).data;
      if (!Array.isArray(data)) throw new Error('fixed verifier pagination shape changed');
      values.push(...data);
      if (data.length < 100) return values;
    }
    throw new Error('complete pagination exceeds explicit bound');
  } });
}

function localEvidence(python) {
  exact(python,['path','sha256','bytes','mode'],'admitted canonical Python');
  const interpreter=readFile(python.path);
  if (digest(interpreter)!==python.sha256 || interpreter.length!==python.bytes || (fs.statSync(python.path).mode & 0o7777)!==python.mode) throw new Error('canonical Python identity changed');
  const code = "import hashlib,json,sys; from pathlib import Path; sys.path.insert(0,sys.argv[1]); from scripts.masterpiece import control_plane as c; r=Path(sys.argv[1]); c.validate_canonical_state(r); s=c.require_clean_snapshot(r); paths=['scripts/masterpiece/control_plane.py','scripts/masterpiece/run-round.sh']; print(json.dumps({'source':s,'launcher':{p:hashlib.sha256((r/p).read_bytes()).hexdigest() for p in paths},'controls':{p:({'sha256':hashlib.sha256((r/p).read_bytes()).hexdigest(),'mode':(r/p).stat().st_mode & 0o7777} if (r/p).exists() else None) for p in sorted(c.MUTABLE_CONTROL_OUTPUTS)},'modes':{i['path']:(r/i['path']).stat().st_mode & 0o7777 for i in s['manifest']}},sort_keys=True))";
  const result = spawnSync(python.path, ['-I', '-B', '-c', code, ROOT], {
    cwd: ROOT, env: { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', PYTHONDONTWRITEBYTECODE: '1' },
    encoding: 'utf8', maxBuffer: MAX_BYTES,
  });
  if (result.error || result.status !== 0) throw new Error('canonical clean source/committed state refused');
  return JSON.parse(result.stdout);
}
function validateExpected(value) {
  exact(value, ['schema', 'node', 'operation_id', 'owner', 'graph_binding', 'publication', 'settlement', 'launcher_paths', 'python'], 'Git expected');
  exact(value.settlement, ['branch', 'commit', 'pr_number'], 'Git settlement');
  if (value.schema !== 'GRAPH_GIT_EXPECTED_V1' || value.node !== 'GIT-AUTHORITY' || !/^[0-9a-f-]{36}$/.test(value.operation_id) || !/^[0-9a-f]{64}$/.test(value.graph_binding) || !value.owner || !same(value.launcher_paths, LAUNCHER_PATHS)) throw new Error('invalid Git expected identity');
  if (!['main', 'dev'].includes(value.settlement.branch) || !/^[0-9a-f]{40}$/.test(value.settlement.commit) || value.settlement.pr_number !== null && (!Number.isSafeInteger(value.settlement.pr_number) || value.settlement.pr_number <= 0)) throw new Error('invalid settlement lookup reference');
  if (value.publication !== null) {
    exact(value.publication, ['before_head', 'before_source_fingerprint', 'after_source_fingerprint', 'paths_sha256', 'producer_receipt_sha256'], 'publication');
    if (!/^[0-9a-f]{40}$/.test(value.publication.before_head) || Object.entries(value.publication).some(([k, v]) => k !== 'before_head' && !/^[0-9a-f]{64}$/.test(v))) throw new Error('invalid publication identity');
  }
}

/** Closed-PR transaction replay, separate from OPEN-PR conformance admission.
 * Branch vocabulary is the finite route in scripts/check-pr-spec-contract.mjs:268-315.
 * The actual selected commit is the immutable parent witness; API PR metadata
 * must agree with it. This never calls a closed PR "open" or invents approval.
 */
export function validateMergedSettlement(pr, commit, settlement, headCommit = null) {
  const problems = []; let transaction_kind = null;
  const oid = value => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value);
  const repository = value => value?.id === 1067021582 && value?.full_name === 'MILTONADINA/BrightPath';
  const base = pr?.base?.ref; const head = pr?.head?.ref;
  const work = typeof head === 'string' && /^(?:feature|fix|chore|release|dependabot)\/[a-z0-9][a-z0-9._/-]*$/.test(head);
  const hotfix = typeof head === 'string' && /^hotfix\/[a-z0-9][a-z0-9._/-]*$/.test(head);
  const protectedRoute = base === 'main' && (head === 'dev' || hotfix) || base === 'dev' && head === 'main';
  const workRoute = base === 'dev' && work;
  if (!protectedRoute && !workRoute) problems.push('merged PR source/base refs are outside the canonical closed route');
  if (pr?.state !== 'closed' || pr?.merged !== true || !Number.isSafeInteger(pr?.id) || pr.id <= 0 ||
      pr?.number !== settlement.pr_number || !repository(pr?.base?.repo) || !repository(pr?.head?.repo) ||
      base !== settlement.branch || !oid(pr?.base?.sha) || !oid(pr?.head?.sha) ||
      pr?.merge_commit_sha !== settlement.commit || commit?.sha !== settlement.commit ||
      !Array.isArray(commit?.parents) || commit.parents.some(parent => !oid(parent?.sha))) {
    problems.push('actual merged PR identity/immutable commit differs from the selected transaction');
    return { transaction_kind, problems };
  }
  const parents = commit.parents.map(parent => parent.sha);
  if (protectedRoute) {
    if (!same(parents, [pr.base.sha, pr.head.sha])) {
      problems.push('protected merged PR must match both exact base and source parents');
    } else transaction_kind = 'PROTECTED_TWO_PARENT_MERGE';
  } else if (workRoute) {
    // A squash or single-commit rebase has one parent, not an invented second
    // parent. Require exact base ancestry AND complete source tree equality.
    // GitHub's merged PR association binds the original head to this commit;
    // this proves the resulting bytes, not a fabricated historical PR check.
    if (parents.length !== 1 || parents[0] !== pr.base.sha) {
      problems.push('ordinary PR rebase lineage is not established: retain this refusal and use a later actual canonical dev-to-main/main-to-dev protected merge through OWNER_GIT settlement references');
    } else if (headCommit?.sha !== pr.head.sha || !oid(commit?.commit?.tree?.sha) ||
               commit.commit.tree.sha !== headCommit?.commit?.tree?.sha) {
      problems.push('ordinary single-parent PR publication lacks exact original-head/result tree equality');
    } else transaction_kind = 'SINGLE_PARENT_PR_PUBLICATION';
  }
  return { transaction_kind, problems };
}

/** deps are direct test injection only; the fixed CLI cannot supply them. */
export async function observeGitAuthority({ expected, outputDirectory }, deps = {}) {
  validateExpected(expected);
  const directory = path.resolve(outputDirectory);
  if (fs.existsSync(directory)) throw new Error('owner observation requires a new private evidence directory');
  const parent = fs.lstatSync(path.dirname(directory));
  if (!parent.isDirectory() || parent.isSymbolicLink()) throw new Error('owner evidence parent is not a real directory');
  fs.mkdirSync(directory, { mode: 0o700 });
  writeNew(path.join(directory, 'intent.json'), { schema: 'GRAPH_GIT_OBSERVATION_INTENT_V1', expected });
  const transcript = []; const problems = []; const started = new Date().toISOString();
  const observed = { repository_id: null, default_branch: null, main_sha: null, dev_sha: null,
    settlement: null, local_source_fingerprint: null, launcher_sha256: null,
    workflow_sha256: null, api_transcript_sha256: null };
  let complete = false; let drift = false;
  const token = deps.token ?? process.env.BRANCH_GOVERNANCE_TOKEN;
  try {
    if (typeof token !== 'string' || !token.trim()) throw new Error('explicit governance credential is absent');
    const local = (deps.localEvidence ?? localEvidence)(expected.python);
    observed.local_source_fingerprint = local.source.fingerprint;
    observed.launcher_sha256 = digest(local.launcher);
    const initial = readOnlyFacade({ token, transcript, routes: [], fetchImpl: deps.fetchImpl });
    const repository = (await initial.request('GET /repos/{owner}/{repo}', REPOSITORY)).data;
    const main = (await initial.request('GET /repos/{owner}/{repo}/branches/{branch}', { ...REPOSITORY, branch: 'main' })).data;
    const content = (await initial.request('GET /repos/{owner}/{repo}/contents/{path}', { ...REPOSITORY, path: '.github/workflows/branch-protection-check.yml', ref: main.commit?.sha })).data;
    if (content.encoding !== 'base64' || typeof content.content !== 'string') throw new Error('trusted workflow content is absent');
    const bytes = Buffer.from(content.content.replace(/\n/g, ''), 'base64');
    const prefix = verifierPrefix(bytes);
    observed.workflow_sha256 = digest(bytes);
    const routes = [...prefix.matchAll(/['"](GET \/[^'"\n]+)['"]/g)].map(m => m[1]);
    const github = readOnlyFacade({ token, transcript, routes, fetchImpl: deps.fetchImpl });
    const appId = (await github.request('GET /repos/{owner}/{repo}/actions/variables/{name}', { ...REPOSITORY, name: 'PR_SPEC_APP_ID' })).data;
    const appSlug = (await github.request('GET /repos/{owner}/{repo}/actions/variables/{name}', { ...REPOSITORY, name: 'PR_SPEC_APP_SLUG' })).data;
    const sandbox = vm.createContext({ github, context: { repo: REPOSITORY }, core: { info: () => {} },
      process: { env: { HAS_GOVERNANCE_TOKEN: 'true', PR_SPEC_APP_ID: appId.value, PR_SPEC_APP_SLUG: appSlug.value } } },
    { codeGeneration: { strings: false, wasm: false } });
    const result = await vm.runInContext(`(async () => {${prefix}\n})()`, sandbox);
    problems.push(...result.problems);
    observed.repository_id = repository.id; observed.default_branch = repository.default_branch;
    observed.main_sha = result.branch_heads.main ?? null; observed.dev_sha = result.branch_heads.dev ?? null;
    if (result.branch_heads[expected.settlement.branch] !== expected.settlement.commit ||
        (expected.publication === null ? local.source.head !== expected.settlement.commit : expected.publication.before_head !== expected.settlement.commit)) problems.push('actual protected base/local settlement differs from exact expected commit');
    observed.settlement = { ...expected.settlement, pr: null };
    if (expected.publication !== null) {
      // The Python lifecycle must additionally replay the precise producer and
      // singleton publication relation. This observer supplies live settlement.
      if (expected.publication.after_source_fingerprint !== local.source.fingerprint) problems.push('publication source fingerprint differs from actual clean source');
    }
    if (expected.settlement.pr_number !== null) {
      const pr = (await github.request('GET /repos/{owner}/{repo}/pulls/{pull_number}', { ...REPOSITORY, pull_number: expected.settlement.pr_number })).data;
      const commit = (await github.request('GET /repos/{owner}/{repo}/commits/{ref}', { ...REPOSITORY, ref: expected.settlement.commit })).data;
      let headCommit = null;
      if (pr.base?.ref === 'dev' && pr.head?.ref !== 'main' && /^[0-9a-f]{40}$/.test(pr.head?.sha ?? '')) {
        headCommit = (await github.request('GET /repos/{owner}/{repo}/commits/{ref}', { ...REPOSITORY, ref: pr.head.sha })).data;
      }
      const transaction = validateMergedSettlement(pr, commit, expected.settlement, headCommit);
      problems.push(...transaction.problems);
      observed.settlement.pr = { id: pr.id, number: pr.number, base_ref: pr.base?.ref, head_ref: pr.head?.ref,
        base: pr.base?.sha, head: pr.head?.sha, merge: pr.merge_commit_sha, updated_at: pr.updated_at,
        parents: commit.parents?.map(p => p.sha), transaction_kind: transaction.transaction_kind,
        original_head_tree: headCommit?.commit?.tree?.sha ?? null };
    }
    // Re-fetch each complete consumed GET, including expected 404 observations.
    // API reads are not atomic; exact disagreement remains a blocker.
    const first = structuredClone(transcript);
    const terminal = [];
    const replay = readOnlyFacade({ token, transcript: terminal, routes, fetchImpl: deps.fetchImpl });
    for (const item of first) {
      try { await replay.request(item.route, item.parameters); } catch (_error) { /* compared below; no error becomes a successful absence */ }
    }
    if (!same(first, terminal) || !same(local, (deps.localEvidence ?? localEvidence)(expected.python))) {
      drift = true; problems.push('local source or consumed remote identities changed during terminal replay');
    }
    transcript.push({ terminal_replay: terminal });
    complete = true;
  } catch (error) { problems.push(String(error.message ?? error)); }
  writeNew(path.join(directory, 'api-transcript.json'), transcript);
  observed.api_transcript_sha256 = digest(readFile(path.join(directory, 'api-transcript.json')));
  const value = { schema: 'GRAPH_GIT_OBSERVATION_V1', operation_id: expected.operation_id,
    node: 'GIT-AUTHORITY', state: drift ? 'RECONCILIATION_REQUIRED' : complete && problems.length === 0 ? 'CURRENT_GIT_EVIDENCE' : 'NOT_ADMITTED',
    expected_sha256: digest(expected), observed, problems,
    api_observation: { started_at: started, finished_at: new Date().toISOString(), get_count: transcript.filter(x => x.route).length, complete },
    authority: { implementation: false, product: false, release: false } };
  writeNew(path.join(directory, 'receipt.json'), value);
  return value;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 5 || process.argv[2] !== 'observe') throw new Error('fixed owner observer requires observe <expected.json> <new-output-directory>');
    const expected = JSON.parse(readFile(process.argv[3]).toString('utf8'));
    const value = await observeGitAuthority({ expected, outputDirectory: process.argv[4] });
    process.stdout.write(`${canonical(value)}\n`);
    process.exitCode = value.state === 'CURRENT_GIT_EVIDENCE' ? 0 : 1;
  } catch (error) { process.stderr.write(`${error.message}\n`); process.exitCode = 2; }
}
