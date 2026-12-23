// Runs every SQL mutant of platform-price-list-lifecycle.test.mjs, one at a
// time. The tests build on each other, so each run is the whole file; a mutant
// is killed only when it loaded (MUTATION_APPLIED) and its named test failed
// for a reason other than a hook. No file is edited: the mutation lives in the
// disposable in-memory database. Run from the repository root:
//   node docs/evidence/platform-price-list-lifecycle-mutations.mjs
import { spawnSync } from 'node:child_process';

const proof = 'docs/evidence/platform-price-list-lifecycle.test.mjs';
const none = 'with no approved version nothing is in force';
const draft = 'draft then second-operator approval';
const offer = 'a school offer is priced from the approved version';
const mutants = {
  reader_takes_draft_publication: none,
  offer_no_approved: none,
  // Only the price list lookup is mutated, so the first failure is where one
  // approved list is in force and a later approved one is not yet effective.
  reader_takes_newest: 'a newer unapproved or not yet effective version',
  self_approval: draft,
  draft_key_ignored: draft,
  draft_key_loose: draft,
  second_person_constraint: 'the database itself refuses a same-person approval row',
  approve_key_loose: draft,
  drafts_rewritable: 'drafts, approvals and school offers are append-only',
  school_offers_rewritable: 'drafts, approvals and school offers are append-only',
  offer_approvals_truncatable: 'drafts, approvals and school offers are append-only',
  browser_reads_offers: 'drafts, approvals and school offers are append-only',
  browser_runs_approve: 'drafts, approvals and school offers are append-only',
  offer_self_approval: offer,
  offer_counts_withdrawn: offer,
  offer_minimum: 'a school below the minimum is offered the minimum',
  offer_group_tenant: 'refusals: unknown school',
  offer_currency: 'refusals: unknown school',
  offer_superseded: 'a newer unapproved or not yet effective version',
  offer_approval_unguarded: 'the existing catalogue approval cannot approve a price list offer',
};

function run(mutation) {
  const env = { ...process.env, TSX_TSCONFIG_PATH: 'backend/tsconfig.json' };
  delete env.PRICE_LIST_MUTATION;
  if (mutation) env.PRICE_LIST_MUTATION = mutation;
  const args = ['--import', 'tsx', '--test', '--test-reporter=tap', '--test-concurrency=1', proof];
  const result = spawnSync(process.execPath, args, { env, encoding: 'utf8' });
  return { status: result.status, out: `${result.stdout}${result.stderr}` };
}

let survivors = 0;
for (const [mutation, name] of Object.entries(mutants)) {
  const { status, out } = run(mutation);
  const failed = out.split('\n').find((line) => /^not ok \d+ - /.test(line) && line.includes(name));
  const block = failed ? out.slice(out.indexOf(failed)).split('\n  ...')[0] : '';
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
const green = run();
for (const line of green.out.split('\n'))
  if (/^(not )?ok \d+ - |^# (tests|pass|fail|skipped|PERSISTENCE)/.test(line)) console.log(line);
console.log(`SURVIVORS: ${survivors}; UNMUTATED EXIT: ${green.status}`);
process.exitCode = survivors === 0 && green.status === 0 ? 0 : 1;
