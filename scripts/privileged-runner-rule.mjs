// Runner-placement rule for INV-VERIFY-050: a secret-bearing or privileged job
// MUST NOT run on the shared self-hosted runner (vars.BP_LINUX_RUNNER).
//
// Privileged means any of:
//   - the job declares `environment:`
//   - the workflow triggers on `pull_request_target`
//   - the workflow is deploy-*, backup-database, branch-protection-check or
//     pr-spec-contract
//   - the job (or workflow-level env/defaults/on) uses the `secrets` context in
//     any form other than `secrets.GITHUB_TOKEN`: `secrets.X`, `secrets['X']`,
//     `toJSON(secrets)`, a bare `secrets`, or a `secrets:` block / `secrets:
//     inherit`
//   - the job or workflow requests `permissions: id-token: write` (OIDC) or
//     `write-all`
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

function oidcIn(permissions) {
  if (typeof permissions === 'string') return permissions.toLowerCase() === 'write-all' ? 'write-all' : null;
  if (permissions && typeof permissions === 'object' &&
      String(permissions['id-token']).toLowerCase() === 'write') return 'id-token: write';
  return null;
}

function walk(path, workflow, inherited, workflows, depth, errors) {
  const base = path.split('/').pop().replace(/\.ya?ml$/, '');
  const events = workflow?.on ?? workflow?.true;
  const targeted = Array.isArray(events) ? events.includes('pull_request_target')
    : (events && typeof events === 'object' && 'pull_request_target' in events) ||
      events === 'pull_request_target';
  const { jobs, ...header } = workflow ?? {};
  const headerSecrets = secretsIn(header);
  const headerOidc = oidcIn(header.permissions);
  for (const [id, job] of Object.entries(jobs ?? {})) {
    if (!job || typeof job !== 'object') continue;
    const reasons = inherited ? [inherited] : [];
    if ('environment' in job) reasons.push('declares environment');
    if (targeted) reasons.push('runs in a pull_request_target workflow');
    const names = [...new Set([...headerSecrets, ...secretsIn(job)])];
    if (names.length) reasons.push(`references ${names[0]}`);
    const oidc = headerOidc ?? oidcIn(job.permissions);
    if (oidc) reasons.push(`requests ${oidc} permissions`);
    if (PRIVILEGED_WORKFLOWS.test(base)) reasons.push(`${NAME_REASON} ${base}`);
    if ('runs-on' in job) {
      if (reasons.length && !HOSTED.includes(job['runs-on'])) {
        errors.push(`${path} job ${id} ${reasons[0]} but its runs-on is not GitHub-hosted ` +
          'ubuntu-latest; privileged jobs never run on the shared self-hosted runner');
      }
    } else if (typeof job.uses === 'string') {
      // Name-based placement does not follow a call: post-deploy-smoke is called
      // by deploy-* workflows with only a target_url input.
      const carried = reasons.filter((reason) => !reason.startsWith(NAME_REASON));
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
