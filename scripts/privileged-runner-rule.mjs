// Runner-placement rule for INV-VERIFY-050: a secret-bearing or privileged job
// MUST NOT run on the shared self-hosted runner (vars.BP_LINUX_RUNNER).
//
// Privileged means any of:
//   - the job declares `environment:`
//   - the workflow triggers on `pull_request_target`, `workflow_run` or
//     `issue_comment` (default-branch triggers that run with secrets and a
//     write token against attacker-influenced input)
//   - the job consumes `needs.<id>.outputs` of a job whose `outputs:` expose a
//     secret (an output can carry a secret out of a hosted job). Outputs that
//     only come from steps, such as a deployment URL, are not treated as secrets.
//   - the workflow is deploy-*, backup-database, branch-protection-check or
//     pr-spec-contract
//   - the job (or workflow-level env/defaults/on) uses the `secrets` context in
//     any form other than `secrets.GITHUB_TOKEN`: `secrets.X`, `secrets['X']`,
//     `toJSON(secrets)`, a bare `secrets`, or a `secrets:` block / `secrets:
//     inherit`
//   - the effective job token requests any write permission (including OIDC)
//     or `write-all`; a job mapping replaces the workflow permission mapping
//   - the job is a reusable-workflow call (`uses:`) that is itself privileged by
//     any rule above except the workflow-name rule: every job of the callee,
//     transitively, is then privileged too. A remote callee cannot be inspected
//     and is refused.
// Such a job's runs-on MUST be exactly `ubuntu-latest`. GitHub-hosted
// `macos-latest` is also admitted: the rule protects the self-hosted runner, and
// the iOS build is hosted-only. A matrix or expression runs-on is not admitted.
const HOSTED = ['ubuntu-latest', 'macos-latest'];
const PRIVILEGED_WORKFLOWS = /^(deploy-.*|backup-database|branch-protection-check|pr-spec-contract)$/;
const NAME_REASON = 'is in privileged workflow';
const MAX_DEPTH = 8;
const MIN_WORKFLOW_JOBS = 1;
const PRIVILEGED_TRIGGERS = ['pull_request_target', 'workflow_run', 'issue_comment'];

function scanExpression(expression, found) {
  for (const match of expression.matchAll(/\bsecrets\b(?:\s*\.\s*([A-Za-z0-9_-]+)|(\s*\[))?/gi)) {
    if (match[1]) {
      if (match[1].toUpperCase() !== 'GITHUB_TOKEN') found.add(`secrets.${match[1]}`);
    } else {
      found.add('the secrets context');
    }
  }
}

function secretsIn(value, found = new Set()) {
  if (typeof value === 'string') {
    for (const match of value.matchAll(/\$\{\{([\s\S]*?)\}\}/g)) scanExpression(match[1], found);
  } else if (Array.isArray(value)) {
    for (const item of value) secretsIn(item, found);
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (key.toLowerCase() === 'secrets') found.add('a secrets: block');
      // `if:` takes a bare expression, without ${{ }}.
      if (key === 'if' && typeof item === 'string') scanExpression(item, found);
      secretsIn(item, found);
    }
  }
  return [...found];
}

function writePermissionIn(permissions) {
  if (typeof permissions === 'string')
    return permissions.toLowerCase() === 'write-all' ? 'write-all' : null;
  if (permissions && typeof permissions === 'object') {
    const entry = Object.entries(permissions).find(
      ([, value]) => String(value).toLowerCase() === 'write'
    );
    if (entry) return `${entry[0]}: write`;
  }
  return null;
}

// True when `text` reads `needs.<id>.outputs` (dot or bracket spelling).
function readsOutputsOf(text, id) {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const ref = `(?:\\.\\s*${escaped}\\b|\\[\\s*\\\\?['"]${escaped}\\\\?['"]\\s*\\])`;
  return new RegExp(`\\bneeds\\s*${ref}\\s*(?:\\.\\s*outputs\\b|\\[\\s*\\\\?['"]outputs\\\\?['"])`).test(text);
}

function walk(path, workflow, inherited, workflows, depth, errors, placements = null) {
  const base = path.split('/').pop().replace(/\.ya?ml$/, '');
  const events = workflow?.on ?? workflow?.true;
  const triggers = Array.isArray(events) ? events
    : (events && typeof events === 'object') ? Object.keys(events)
      : (typeof events === 'string' ? [events] : []);
  const privilegedTrigger = PRIVILEGED_TRIGGERS.find((trigger) => triggers.includes(trigger));
  const { jobs, ...header } = workflow ?? {};
  const headerSecrets = secretsIn(header);

  const entries = Object.entries(jobs ?? {}).filter(([, job]) => job && typeof job === 'object');
  // Reasons that follow the job's content, not the workflow's name.
  const carriedById = new Map();
  if (entries.length < MIN_WORKFLOW_JOBS) {
    errors.push(`${path} walked ${entries.length} jobs; floor is ${MIN_WORKFLOW_JOBS}, ` +
      'so no runner placement was proven');
    return;
  }
  for (const [id, job] of entries) {
    const carried = inherited ? [inherited] : [];
    if ('environment' in job) carried.push('declares environment');
    if (privilegedTrigger) carried.push(`runs in a ${privilegedTrigger} workflow`);
    const names = [...new Set([...headerSecrets, ...secretsIn(job)])];
    if (names.length) carried.push(`references ${names[0]}`);
    const writePermission = writePermissionIn('permissions' in job ? job.permissions : header.permissions);
    if (writePermission) carried.push(`requests ${writePermission} permissions`);
    carriedById.set(id, carried);
  }
  // A job reading `needs.<id>.outputs` of a job whose `outputs:` expose a secret
  // (directly, or by relaying another such output) is privileged too. An output
  // that merely comes from a step of a privileged job, like a deployment URL, is
  // not treated as a secret: statically, only a declared secret reference is.
  const leaks = new Map();
  for (let changed = true; changed;) {
    changed = false;
    for (const [id, job] of entries) {
      if (leaks.has(id)) continue;
      const outputs = JSON.stringify(job.outputs ?? {});
      const names = secretsIn(job.outputs ?? {});
      const relayed = [...leaks.keys()].find((other) => other !== id && readsOutputsOf(outputs, other));
      if (names.length) leaks.set(id, `outputs ${names[0]}`);
      else if (relayed) leaks.set(id, `relays outputs of ${relayed}`);
      else continue;
      changed = true;
    }
  }
  for (const [id, job] of entries) {
    const text = JSON.stringify(job);
    for (const [other, how] of leaks) {
      if (other === id || !readsOutputsOf(text, other)) continue;
      carriedById.get(id).push(`consumes outputs of ${other} which ${how}`);
      break;
    }
  }
  for (const [id, job] of entries) {
    const carried = carriedById.get(id);
    const reasons = [...carried];
    if (PRIVILEGED_WORKFLOWS.test(base)) reasons.push(`${NAME_REASON} ${base}`);
    if (placements && ('runs-on' in job || typeof job.uses === 'string')) {
      placements.push({ id, job, privileged: reasons.length > 0, triggers });
    }
    if ('runs-on' in job) {
      if (reasons.length && !HOSTED.includes(job['runs-on'])) {
        errors.push(`${path} job ${id} ${reasons[0]} but its runs-on is not GitHub-hosted ` +
          'ubuntu-latest; privileged jobs never run on the shared self-hosted runner');
      }
    } else if (typeof job.uses === 'string') {
      // Name-based placement does not follow a call: post-deploy-smoke is called
      // by deploy-* workflows with only a target_url input.
      if (!carried.length) continue;
      const callee = job.uses.startsWith('./') ? job.uses.slice(2) : null;
      if (!callee || !workflows.has(callee)) {
        errors.push(`${path} job ${id} ${carried[0]} but calls ${job.uses}, which cannot be inspected; ` +
          'privileged jobs never run on the shared self-hosted runner');
      } else if (depth >= MAX_DEPTH) {
        errors.push(`${path} job ${id} calls reusable workflows nested deeper than ${MAX_DEPTH}`);
      } else {
        walk(callee, workflows.get(callee), `is called by ${path} job ${id} which ${carried[0]}`,
          workflows, depth + 1, errors);
      }
    }
  }
}

// `workflows` maps repo-relative path (`.github/workflows/x.yml`) to the parsed
// workflow, so reusable-workflow callees can be followed.
export function privilegedRunnerProblems(path, workflow, workflows = new Map()) {
  const errors = [];
  walk(path, workflow, null, workflows, 0, errors);
  return errors;
}

// Routing rule (INV-VERIFY-050): every NON-privileged job that runs on
// `pull_request` MUST use exactly the BP_LINUX_RUNNER expression, so the free
// local runners serve it and the hosted fallback applies only when the variable
// is unset. Privileged jobs stay hosted (rule above). A job that cannot run on
// the linux-arm64 container is listed here with its reason; the entry is closed
// (a stale or now-privileged entry fails) and may only shrink.
export const RUNNER_EXPRESSION = '${{ fromJSON(vars.BP_LINUX_RUNNER || \'"ubuntu-latest"\') }}';
export const HOSTED_EXEMPTIONS = new Map([
  ['.github/workflows/e2e-tests.yml#e2e-backend',
    'secret-free (local database containers, literal test values) but services: containers, ' +
    '`supabase db start` and the seed step are unproven on a bp-local runner; kept hosted by CTO ruling R-CILA-1'],
  ['.github/workflows/schema-validation.yml#generated-types-freshness',
    '`supabase db start` and `supabase gen types --local` start the full Supabase container set ' +
    'on linux-arm64 through the colima bp-ci socket; no bp-local run is recorded, so it stays hosted'],
]);
// Second route (INV-VERIFY-050): a non-privileged pull_request job that the
// linux-arm64 container cannot run, but a native macOS arm64 runner (labels
// self-hosted, macos-local) can, declares exactly MACOS_RUNNER_EXPRESSION.
// While vars.BP_MACOS_RUNNER is unset it falls back to the job's previous
// GitHub-hosted ubuntu-latest placement, so nothing moves until the variable is
// set. The list is closed like HOSTED_EXEMPTIONS: a job on this expression that
// is not listed, a listed job on any other runs-on, a listed job that is
// privileged or not a pull_request job, and a listed job that no longer exists
// all fail. Privileged jobs can never use it (the placement rule above admits
// only literal ubuntu-latest or macos-latest for them).
export const MACOS_RUNNER_EXPRESSION = '${{ fromJSON(vars.BP_MACOS_RUNNER || \'"ubuntu-latest"\') }}';
export const MACOS_ROUTED_JOBS = new Map([
  ['.github/workflows/ci-comprehensive.yml#test',
    'each vitest shard peaks at ~7-9 GB, too close to the 10 GB linux runner container cap; ' +
    'the native macOS runner has no per-container cap'],
  ['.github/workflows/flutter-ci.yml#analyze-and-test',
    'runs flutter build apk/appbundle; Android SDK build-tools (aapt2) have no linux-arm64 build, ' +
    'but do have a darwin-arm64 build'],
  ['.github/workflows/performance.yml#lighthouse',
    'Lighthouse CI and scripts/check-preview.mjs (channel: chrome) need Google Chrome, which has no ' +
    'linux-arm64 build but has a macOS arm64 build'],
]);
// Exact: the whole `if` is this comparison (optionally wrapped in ${{ }}). A
// compound such as `... != 'pull_request' || X` still runs on pull requests.
// The `${{ }}` wrapper is all-or-nothing: a stray `}}` does not count. Expressions
// only have single-quoted strings, so the double-quoted spelling is not accepted.
const NOT_ON_PR_TEST = String.raw`github\.event_name\s*!=\s*'pull_request'`;
const NOT_ON_PR = new RegExp(String.raw`^\s*(?:\$\{\{\s*${NOT_ON_PR_TEST}\s*\}\}|${NOT_ON_PR_TEST})\s*$`);

// A non-privileged pull_request job that only calls a reusable workflow has no
// runs-on of its own; the callee's jobs are what run, so they are routed too.
function calledJobProblems(key, uses, workflows, depth = 0) {
  const callee = uses.startsWith('./') ? uses.slice(2) : null;
  if (!callee || !workflows.has(callee)) {
    return [`${key} runs on pull_request and calls ${uses}, which cannot be inspected; ` +
      'its jobs cannot be proven routed through vars.BP_LINUX_RUNNER'];
  }
  if (depth >= MAX_DEPTH) return [`${key} calls reusable workflows nested deeper than ${MAX_DEPTH}`];
  const errors = [];
  for (const [id, job] of Object.entries(workflows.get(callee)?.jobs ?? {})) {
    if (!job || typeof job !== 'object') continue;
    if (typeof job.uses === 'string') {
      errors.push(...calledJobProblems(`${callee}#${id}`, job.uses, workflows, depth + 1));
    } else if (job['runs-on'] !== RUNNER_EXPRESSION && job['runs-on'] !== 'macos-latest') {
      errors.push(`${callee}#${id} is called by pull_request job ${key} but its runs-on is not ` +
        `${RUNNER_EXPRESSION}; route it through vars.BP_LINUX_RUNNER`);
    }
  }
  return errors;
}

// `complete` means `workflows` is every workflow file, so an exemption whose
// file is absent (deleted or renamed) is stale and rejected too.
export function localRunnerRoutingProblems(workflows, { complete = false } = {}) {
  const errors = [];
  const seen = new Set();
  const seenMac = new Set();
  for (const [path, workflow] of workflows) {
    const placements = [];
    walk(path, workflow, null, workflows, 0, [], placements);
    for (const { id, job, privileged, triggers } of placements) {
      const key = `${path}#${id}`;
      const onPullRequest = triggers.includes('pull_request') &&
        !(typeof job.if === 'string' && NOT_ON_PR.test(job.if));
      const exempt = HOSTED_EXEMPTIONS.has(key);
      if (exempt) seen.add(key);
      if (exempt && (privileged || !onPullRequest || job['runs-on'] !== 'ubuntu-latest')) {
        errors.push(`${key} is listed in HOSTED_EXEMPTIONS but is ${privileged ? 'privileged' :
          !onPullRequest ? 'not a pull_request job' : 'not hosted ubuntu-latest'}; remove the stale exemption`);
      }
      const macRouted = MACOS_ROUTED_JOBS.has(key);
      if (macRouted) seenMac.add(key);
      if (macRouted && (privileged || !onPullRequest || job['runs-on'] !== MACOS_RUNNER_EXPRESSION)) {
        errors.push(`${key} is listed in MACOS_ROUTED_JOBS but is ${privileged ? 'privileged' :
          !onPullRequest ? 'not a pull_request job' : `not on ${MACOS_RUNNER_EXPRESSION}`}; ` +
          'remove the stale entry');
      }
      if (!macRouted && job['runs-on'] === MACOS_RUNNER_EXPRESSION) {
        errors.push(`${key} runs on ${MACOS_RUNNER_EXPRESSION} but is not listed with its reason in ` +
          'MACOS_ROUTED_JOBS');
      }
      if (privileged || !onPullRequest) continue;
      if (typeof job.uses === 'string') {
        errors.push(...calledJobProblems(key, job.uses, workflows));
        continue;
      }
      if (exempt || macRouted || job['runs-on'] === 'macos-latest') continue;
      if (job['runs-on'] !== RUNNER_EXPRESSION) {
        errors.push(`${key} is non-privileged and runs on pull_request but its runs-on is not ` +
          `${RUNNER_EXPRESSION}; route it through vars.BP_LINUX_RUNNER`);
      }
    }
  }
  for (const key of HOSTED_EXEMPTIONS.keys()) {
    if (seen.has(key)) continue;
    if (workflows.has(key.split('#')[0])) {
      errors.push(`${key} is listed in HOSTED_EXEMPTIONS but no such job exists; remove the stale exemption`);
    } else if (complete) {
      errors.push(`${key} is listed in HOSTED_EXEMPTIONS but its workflow file does not exist; remove the stale exemption`);
    }
  }
  for (const key of MACOS_ROUTED_JOBS.keys()) {
    if (seenMac.has(key)) continue;
    if (workflows.has(key.split('#')[0])) {
      errors.push(`${key} is listed in MACOS_ROUTED_JOBS but no such job exists; remove the stale entry`);
    } else if (complete) {
      errors.push(`${key} is listed in MACOS_ROUTED_JOBS but its workflow file does not exist; remove the stale entry`);
    }
  }
  return errors;
}
