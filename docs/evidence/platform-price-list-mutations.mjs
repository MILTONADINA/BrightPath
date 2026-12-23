// Runs every SQL mutant of platform-price-list-persistence.test.mjs, one at a
// time, against its one test. A mutant counts as killed only when it loaded
// (MUTATION_APPLIED) and the named test failed for a reason other than a hook.
// No file is edited: the mutation lives in the disposable in-memory database.
// Run from the repository root:
//   node docs/evidence/platform-price-list-mutations.mjs
import { spawnSync } from 'node:child_process';

const proof = 'docs/evidence/platform-price-list-persistence.test.mjs';
const rows = {
  'seeded regional prices and all minimum boundaries': ['minimum', 'timezone', 'tax'],
  'products above Number safe integer range remain exact strings': ['float'],
  'exact cents and integer-only count inputs never round money': ['rounding', 'fraction'],
  'region map covers all countries and areas without a wildcard': ['regions'],
  'public portal and marketing reads carry trial terms, tax and no publisher identity': [
    'trial',
    'identity',
  ],
  'new versions affect the next billing period, never a period already begun': ['version'],
  'publication is audited atomically and rejects invalid or retroactive versions': ['audit'],
  'invalid publication payloads and past effective dates are refused': ['future', 'validation'],
  'accepted quotes are exact, immutable, replay-safe and scoped through a real transport': [
    'replay',
  ],
  'forged acceptance, changed quantity, and swapped tenant-school are refused': ['reconfirm'],
  'published versions cannot be edited, deleted or truncated by operators': [
    'immutable',
    'immutable_quotes',
    'immutable_audit',
    'truncate',
  ],
  'browser privileges and independent RLS deny every new table and function': [
    'rls',
    'privileges',
    'service_dml',
  ],
  'accepted quote reads are scoped by tenant and by school': ['read_tenant', 'read_school'],
  'a sibling school acceptance writes its own row and never returns another school': [
    'write_school',
  ],
  'a row filed under another tenant for the same school is neither returned nor reused': [
    'write_tenant',
  ],
  'a school outside the tenant is refused': ['scope'],
  'a replay by another actor is refused': ['conflict_actor'],
  'a replay with another window end is refused': ['conflict_end'],
  'a billing window that does not end after it starts is refused': ['period_window'],
  'an unmapped country is unavailable, never a default region': ['default_region'],
  'missing trial terms make the quote unavailable': ['no_trial_terms'],
  'a negative student count is refused': ['negative'],
  'a student count above the bound is refused': ['oversize'],
  'a publication without a named actor is refused': ['actor'],
  'a publication at an instant another version holds is refused; an earlier date is not': [
    'monotonic',
  ],
  'only the backend role may execute the pricing functions': [
    'exec_service',
    'exec_browser',
    'exec_public',
  ],
};

function run(name, mutation) {
  const env = { ...process.env };
  delete env.PRICING_MUTATION;
  if (mutation) env.PRICING_MUTATION = mutation;
  const args = ['--import', 'tsx', '--test', '--test-reporter=tap', '--test-concurrency=1'];
  if (name) args.push(`--test-name-pattern=^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
  const result = spawnSync(process.execPath, [...args, proof], { env, encoding: 'utf8' });
  return { status: result.status, out: `${result.stdout}${result.stderr}` };
}

let survivors = 0;
for (const [name, mutations] of Object.entries(rows)) {
  for (const mutation of mutations) {
    const { status, out } = run(name, mutation);
    const failed = out
      .split('\n')
      .find((line) => /^not ok \d+ - /.test(line) && line.includes(name));
    const block = failed ? out.slice(out.indexOf(failed)).split('\n  ...')[0] : '';
    // The whole error block, with its actual and expected values, on one line.
    const reason =
      /error: ([\s\S]*?)\n\s*(?:code|name|stack):/
        .exec(block)?.[1]
        .replace(/^\|-/, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 200) ?? '(no error line)';
    const killed =
      status !== 0 &&
      Boolean(failed) &&
      out.includes(`MUTATION_APPLIED: ${mutation}`) &&
      !block.includes('hookFailed');
    if (!killed) survivors += 1;
    console.log(
      `${killed ? 'KILLED' : 'NOT-KILLED'} | ${mutation} | exit ${status} | ${failed ?? 'no failing test line'} | ${reason}`
    );
  }
}
const green = run();
for (const line of green.out.split('\n'))
  if (/^(not )?ok \d+ - |^# (tests|pass|fail|skipped|PERSISTENCE)/.test(line)) console.log(line);
console.log(`SURVIVORS: ${survivors}; UNMUTATED EXIT: ${green.status}`);
process.exitCode = survivors === 0 && green.status === 0 ? 0 : 1;
