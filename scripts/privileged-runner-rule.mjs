// Runner-placement rule for INV-VERIFY-050: a secret-bearing or privileged job
// MUST NOT run on the shared self-hosted runner (vars.BP_LINUX_RUNNER).
//
// Privileged means any of:
//   - the job declares `environment:`
//   - the workflow triggers on `pull_request_target`
//   - the workflow is deploy-*, backup-database, branch-protection-check or
//     pr-spec-contract
//   - the job (or workflow-level env/defaults) references `secrets.X` where X is
//     not GITHUB_TOKEN
// Such a job's runs-on MUST be exactly `ubuntu-latest`. GitHub-hosted
// `macos-latest` is also admitted: the rule protects the self-hosted runner, and
// the iOS build is hosted-only.
const HOSTED = ['ubuntu-latest', 'macos-latest'];
const PRIVILEGED_WORKFLOWS = /^(deploy-.*|backup-database|branch-protection-check|pr-spec-contract)$/;
const SECRET = /secrets\.([A-Za-z0-9_]+)/g;

function secretsIn(value) {
  const names = new Set();
  for (const match of JSON.stringify(value ?? null).matchAll(SECRET)) names.add(match[1]);
  names.delete('GITHUB_TOKEN');
  return [...names];
}

export function privilegedRunnerProblems(path, workflow) {
  const errors = [];
  const base = path.split('/').pop().replace(/\.ya?ml$/, '');
  const events = workflow?.on ?? workflow?.true;
  const targeted = Array.isArray(events) ? events.includes('pull_request_target')
    : (events && typeof events === 'object' && 'pull_request_target' in events) ||
      events === 'pull_request_target';
  const { jobs, ...header } = workflow ?? {};
  const headerSecrets = secretsIn(header);
  for (const [id, job] of Object.entries(jobs ?? {})) {
    if (!job || typeof job !== 'object' || !('runs-on' in job)) continue;
    const reasons = [];
    if ('environment' in job) reasons.push('declares environment');
    if (targeted) reasons.push('runs in a pull_request_target workflow');
    if (PRIVILEGED_WORKFLOWS.test(base)) reasons.push(`is in privileged workflow ${base}`);
    const names = [...new Set([...headerSecrets, ...secretsIn(job)])];
    if (names.length) reasons.push(`references secrets.${names[0]}`);
    if (reasons.length && !HOSTED.includes(job['runs-on'])) {
      errors.push(`${path} job ${id} ${reasons[0]} but its runs-on is not GitHub-hosted ` +
        'ubuntu-latest; privileged jobs never run on the shared self-hosted runner');
    }
  }
  return errors;
}
