// Hosted-runbook practice commands (rehearsal dry run c3de3d9e88): Appendix A, the practice README
// and the runbook steps must agree with the code they drive. Appendix A is never executed here: it
// only runs against the pinned live practice folder. Its source is checked statically, and its pure
// teardown helper is evaluated from the extracted text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const runbook = readFileSync('docs/deployment/HOSTED_RUNBOOK.md', 'utf8');
const readme = readFileSync('deploy/selfhost/practice/README.md', 'utf8');

function appendixSource(text = runbook) {
  const appendix = text.slice(text.indexOf('## Appendix A.'));
  const m = /```js\n([\s\S]*?)\n```/.exec(appendix);
  assert.ok(m, 'Appendix A carries one js block');
  return m[1];
}

/** Every `cmd(label, 'docker', [ 'run', ... ])` array in the appendix, as its string elements. */
function appendixDockerRuns(source) {
  const runs = [];
  for (const m of source.matchAll(/cmd\(\s*([^,]+),\s*'docker',\s*\[([\s\S]*?)\]\)/g)) {
    // String and template elements, and the bare pinned variables (`project`, `run`, `repo`) as templates.
    const items = [...m[2].matchAll(/'([^'\\]*)'|`([^`]*)`|(?<=^|[\s,\[])(project|run|repo)(?=\s*,)/gm)]
      .map((x) => x[1] ?? x[2] ?? `\${${x[3]}}`);
    if (items[0] === 'run') runs.push({ label: m[1].trim(), items });
  }
  return runs;
}

/** Shell commands in ```sh fences and in four-space indented README blocks. */
function shellLines(text) {
  const lines = [];
  for (const m of text.matchAll(/```(?:sh|bash)\n([\s\S]*?)```/g)) lines.push(...m[1].split('\n'));
  for (const m of text.matchAll(/(?:^|\n)\n((?: {4,}\S.*\n?)+)/g))
    lines.push(...m[1].split('\n').map((l) => l.trim()));
  return lines.map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
}

test('D9: every docker run of the candidate image in Appendix A disables the backend HTTP healthcheck', () => {
  const runs = appendixDockerRuns(appendixSource()).filter((r) => r.items.includes('${project}:candidate'));
  assert.deepEqual(runs.map((r) => r.label).sort(), ["'build-allowlist'", "'mount-prime'", 'action'].sort());
  for (const r of runs) assert.ok(r.items.includes('--no-healthcheck'), `${r.label} keeps the image HEALTHCHECK`);
  // The Dockerfile really carries an HTTP HEALTHCHECK, so the flag matters.
  assert.match(readFileSync('backend/Dockerfile.selfhost', 'utf8'), /^HEALTHCHECK [\s\S]*?\/api\/v1\/health/m);
});

test('D9: documented docker run commands of the candidate image disable the healthcheck', () => {
  const lines = [...shellLines(readme), ...shellLines(runbook)].filter((l) => /\bdocker run\b/.test(l) && /:candidate"?\s/.test(l));
  assert.ok(lines.length >= 1, 'the README signer command is found');
  for (const line of lines) assert.match(line, /docker run (?:\S+ )*--no-healthcheck\b/, line);
});

test('D12: core primes the bind mounts read-only, network-less, before starting the provider core', () => {
  const source = appendixSource();
  const core = source.slice(source.indexOf("} else if (action === 'core') {"), source.indexOf("} else if (action === 'db') {"));
  const prime = appendixDockerRuns(core).find((r) => r.label === "'mount-prime'");
  assert.ok(prime, 'core runs mount-prime');
  for (const item of ['--rm', '--no-healthcheck', '--network', 'none', '${run}:/prime/run:ro', '${repo}:/prime/repo:ro'])
    assert.ok(prime.items.includes(item), item);
  assert.ok(prime.items.some((i) => i.includes('bp-selfhost-init.sql')), 'it proves the failing file bind is visible');
  assert.ok(core.indexOf("cmd('mount-prime'") < core.indexOf("dc('core'"), 'prime precedes up');
  assert.match(core, /if \(prime\.code\) process\.exit\(prime\.code\);\s*process\.exitCode = dc\('core'/);
});

function teardownComparison() {
  const source = appendixSource();
  const start = source.indexOf('function teardownComparison(');
  const end = source.indexOf('} // end teardownComparison');
  assert.ok(start >= 0 && end > start, 'Appendix A defines teardownComparison');
  return new Function(`${source.slice(start, end + 1)}; return teardownComparison;`)();
}

test('teardown: only the named protected projects decide unchanged; other projects are listed, not judged', () => {
  const compare = teardownComparison();
  const prefixes = ['bp-v1-20261120-', 'bp-v1b-20261127-'];
  const protectedBefore = ['bp-v1b-20261127-db-1'];
  const before = ['bp-v1b-20261127-db-1', 'bp-job-p-92b7-db-1', 'bp-job-p-c4f1-db-1'];
  // Another job's project changed and this project's own containers are gone: still unchanged.
  const other = compare(before, ['bp-v1b-20261127-db-1', 'bp-job-x-1'], protectedBefore, 'bp-job-p-c4f1', prefixes);
  assert.equal(other.unchanged, true);
  assert.deepEqual(other.otherAdded, ['bp-job-x-1']);
  assert.deepEqual(other.otherRemoved, ['bp-job-p-92b7-db-1']);
  assert.deepEqual([other.protectedAdded, other.protectedRemoved], [[], []]);
  // A protected project changed: unchanged=false with its exact names.
  const started = compare(before, ['bp-v1b-20261127-db-1', 'bp-v1b-20261127-rest-1'], protectedBefore, 'bp-job-p-c4f1', prefixes);
  assert.equal(started.unchanged, false);
  assert.deepEqual(started.protectedAdded, ['bp-v1b-20261127-rest-1']);
  const stopped = compare(before, [], protectedBefore, 'bp-job-p-c4f1', prefixes);
  assert.equal(stopped.unchanged, false);
  assert.deepEqual(stopped.protectedRemoved, ['bp-v1b-20261127-db-1']);
  // A run initialized before the full snapshot existed reports absence instead of guessing.
  const old = compare(null, ['bp-v1b-20261127-db-1'], protectedBefore, 'bp-job-p-c4f1', prefixes);
  assert.equal(old.unchanged, true);
  assert.equal(old.otherAdded, null);
  const source = appendixSource();
  const down = source.slice(source.indexOf("} else if (action === 'down') {"));
  for (const line of ['REHEARSAL_PROTECTED_CHANGE added=', 'REHEARSAL_OTHER_PROJECTS_CHANGE added=', 'REHEARSAL_PROTECTED_PROJECTS unchanged='])
    assert.ok(down.includes(line), line);
  assert.match(source, /put\('containers-before\.json', containerNames\(before\.output\)\);/);
});

// ---- D6: the PUBLICATION operation count and list come from the code ----
// Derived from the generator's own source (practice-root-core.cjs is vendored verbatim into the backend
// canonical mount, so it is read here rather than changed to export the list).
function publicationOperations(source = readFileSync('deploy/selfhost/practice/practice-root-core.cjs', 'utf8')) {
  const m = /const publicationRequirements = \[([^\]]*)\];/.exec(source);
  assert.ok(m, 'practice-root-core.cjs builds PUBLICATION from publicationRequirements');
  const ids = [...m[1].replace(/\/\/.*$/gm, '').matchAll(/'([a-z_.]+)'/g)].map((x) => x[1]);
  assert.ok(ids.length >= 1);
  return ids;
}
const PUBLICATION_OPERATIONS = publicationOperations();
const NUMBERS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

function publicationClaims(text) {
  const claims = [];
  const flat = text.replace(/\s+/g, ' ');
  for (const m of flat.matchAll(/\b(\w+)\s+(?:non-boot\s+)?PUBLICATION\s+operations\b/gi)) claims.push(m[1].toLowerCase());
  for (const m of flat.matchAll(/PUBLICATION\s+(?:stays at|has exactly|has)\s+(\w+)\s+operations\b/gi)) claims.push(m[1].toLowerCase());
  return claims.map((w) => NUMBERS[w] ?? Number(w));
}
function publicationLists(text) {
  const flat = text.replace(/\s+/g, ' ');
  return [...flat.matchAll(/(?:exactly \w+ PUBLICATION operations \(|publicationRequirements` in `practice-root-core\.cjs`: )((?:`[a-z_.]+`[,;]? ?)+)/g)]
    .map((m) => [...m[1].matchAll(/`([a-z_.]+)`/g)].map((x) => x[1]));
}

test('D6: README and runbook state the PUBLICATION count and list the code generates', () => {
  for (const [name, text] of [['README', readme], ['runbook', runbook]]) {
    const claims = publicationClaims(text);
    assert.ok(claims.length >= 1, `${name} states a PUBLICATION count`);
    for (const n of claims) assert.equal(n, PUBLICATION_OPERATIONS.length, `${name} states ${n}`);
    const lists = publicationLists(text);
    assert.ok(lists.length >= 1, `${name} lists the PUBLICATION operations`);
    for (const list of lists) assert.deepEqual(list, [...PUBLICATION_OPERATIONS], name);
  }
  // The derivation follows the code: a sixth requirement in the generator would change the expected count.
  assert.equal(publicationOperations("const publicationRequirements = [\n 'a.b', 'c.d', // 'x.y'\n];").length, 2);
  // Planted drift is caught.
  assert.deepEqual(publicationClaims('The generated PUBLICATION stays at six operations.'), [6]);
  assert.deepEqual(publicationClaims('contains all\nsix PUBLICATION operations plus'), [6]);
});

// ---- D7: a compose `up` followed by a health `exec` in the same block waits for health ----
function shellBlocks(text) {
  const blocks = [...text.matchAll(/```(?:sh|bash)\n([\s\S]*?)```/g)].map((m) => m[1]);
  for (const m of text.matchAll(/(?:^|\n)\n((?: {4,}\S.*\n?)+)/g)) blocks.push(m[1]);
  return blocks.map((b) => b.split('\n').map((l) => l.trim()).filter(Boolean));
}
function unwaitedUps(text) {
  const bad = [];
  for (const block of shellBlocks(text))
    block.forEach((line, i) => {
      if (/\bdocker compose\b.*\bup\b/.test(line) && block.slice(i + 1).some((l) => /\bdocker compose\b.*\bexec\b/.test(l))
        && !/(?:^|\s)--wait(?:\s|$)/.test(line)) bad.push(line);
    });
  return bad;
}

test('D7: every compose up followed by an exec health check in README/runbook passes --wait', () => {
  assert.deepEqual(unwaitedUps(readme), []);
  assert.deepEqual(unwaitedUps(runbook), []);
  const ups = [...shellBlocks(readme), ...shellBlocks(runbook)].flat().filter((l) => /docker compose.*\bup\b.*force-recreate backend/.test(l));
  assert.ok(ups.length >= 2, 'README Terminal B and runbook step 11 recreate the backend');
  assert.deepEqual(unwaitedUps('```sh\ndocker compose -p x up -d backend\ndocker compose -p x exec -T backend node -e 1\n```\n'),
    ['docker compose -p x up -d backend'], 'planted race is caught');
});

// ---- D8 and the fenced-command class check ----
const APPENDIX = appendixSource();
const PROJECT = /^const project = '([^']+)';$/m.exec(APPENDIX)[1];
const RUN = /run !==\s*'([^']+)'/.exec(APPENDIX)[1];
const UUIDS = ['00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000b1'];
const SUBSTITUTE = {
  '$RUN': RUN, '${RUN}': RUN, '$run': RUN, '${run}': RUN, '$repo': `${RUN}/repo`, '${repo}': `${RUN}/repo`,
  '$project': PROJECT, '${project}': PROJECT, '$PROVISIONED_TENANT': UUIDS[0], '$PROVISIONED_SCHOOL': UUIDS[1],
  '<returned-tenant>': UUIDS[0], '<returned-leaf>': UUIDS[1], '$BASE_URL': 'https://bp-job.localhost:20001/',
};

function appendixActions() {
  return new Set([...APPENDIX.matchAll(/action === '([a-z0-9-]+)'/g)].map((m) => m[1]));
}
function declaredSuperseded(text = runbook) {
  const preface = text.slice(text.indexOf('## Appendix A.'), text.indexOf('```js', text.indexOf('## Appendix A.')));
  const m = /Superseded actions: ([^(]+)\(/.exec(preface.replace(/\s+/g, ' '));
  assert.ok(m, 'Appendix A preface declares its superseded actions');
  return new Set([...m[1].matchAll(/`([a-z0-9-]+)`/g)].map((x) => x[1]));
}
/** Actions whose branch reads the pre-custodian operator capture, closed over branches that run them. */
function derivedSuperseded() {
  const chunks = APPENDIX.split(/\n\}\s*else if\s*\(/).map((chunk) => {
    const head = chunk.slice(0, chunk.indexOf(') {') + 1);
    return { names: [...head.matchAll(/action === '([a-z0-9-]+)'/g)].map((m) => m[1]), body: chunk };
  });
  const out = new Set();
  for (let changed = true; changed;) {
    changed = false;
    for (const { names, body } of chunks) {
      const uses = body.includes('operator.private.json') || [...out].some((n) => body.includes(`'${n}'`) && !names.includes(n));
      if (uses) for (const n of names) if (!out.has(n)) { out.add(n); changed = true; }
    }
  }
  return out;
}

function words(line) {
  const out = [];
  for (const m of line.matchAll(/"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g)) out.push(m[1] ?? m[2] ?? m[3]);
  return out.map((w) => Object.entries(SUBSTITUTE).reduce((acc, [k, v]) => acc.split(k).join(v), w));
}
function commandLines(text) {
  const joined = text.replace(/\\\n\s*/g, ' ');
  return [...shellBlocks(joined).flat(), ...[...joined.matchAll(/`(node [^`]+)`/g)].map((m) => m[1])];
}

const { parseArgs, parseSchoolArgs } = await import('../practice/practice-root-args.mjs');
const { parseSmokeArgs } = await import('../practice/first-school-smoke.mjs');
const { actions: custodianActions } = await import('../practice/custodian-run.mjs');
const FROM_ZERO_SUPERSEDED_DRIVER = ['cohort', 'provision-onboard'];

/** Checks one documented command against the real parser it drives; returns its kind or null. */
function checkCommand(line, superseded) {
  const w = words(line);
  const at = (suffix) => w.findIndex((x) => x.endsWith(suffix));
  const leftovers = (args) => args.filter((a) => /\$|<[a-z-]+>/.test(a));
  let i;
  if ((i = at('/rehearsal.mjs')) >= 0 && w[i] === `${RUN}/rehearsal.mjs`) {
    const action = w[i + 2];
    assert.ok(appendixActions().has(action), `${line}: no Appendix A action ${action}`);
    assert.ok(!superseded.has(action), `${line}: superseded action ${action}`);
    return 'appendix';
  }
  if ((i = at('deploy/selfhost/practice/rehearsal.mjs')) >= 0 && w[i - 1] === 'node')
    assert.fail(`${line}: the practice driver runs only as the custodian's child`);
  if ((i = at('custodian-run.mjs')) >= 0) {
    const args = w.slice(i + 1);
    assert.ok(args.length >= 1, line);
    for (const a of args) {
      assert.ok(custodianActions.includes(a), `${line}: no custodian action ${a}`);
      assert.ok(!FROM_ZERO_SUPERSEDED_DRIVER.includes(a), `${line}: ${a} is superseded from zero`);
    }
    return 'custodian';
  }
  if ((i = at('gen-practice-release-root.mjs')) >= 0) {
    const args = w.slice(i + 1);
    assert.deepEqual(leftovers(args), [], `${line}: unknown placeholder`);
    if (args[0] === 'school') parseSchoolArgs(args.slice(1));
    else parseArgs(args);
    return 'generator';
  }
  if (w[0] === 'docker' && w[1] === 'compose' && w.includes('--project-name')) {
    // A practice compose command targets only this run's pinned project with no ambient env file.
    assert.equal(w[w.indexOf('--project-name') + 1], PROJECT, `${line}: another project`);
    assert.equal(w[w.indexOf('--env-file') + 1], '/dev/null', `${line}: ambient env file`);
    return 'compose';
  }
  if ((i = at('first-school-smoke.mjs')) >= 0) {
    const args = w.slice(i + 1);
    assert.deepEqual(leftovers(args), [], `${line}: unknown placeholder`);
    parseSmokeArgs(args);
    return 'smoke';
  }
  return null;
}
function section(n) {
  const start = runbook.indexOf(`\n## ${n}. `);
  return runbook.slice(start, runbook.indexOf('\n## ', start + 5));
}

test('D8: the superseded Appendix A actions are declared, derived from the code, and the driver lists agree', () => {
  const declared = declaredSuperseded();
  assert.deepEqual([...declared].sort(), [...derivedSuperseded()].sort());
  for (const a of declared) assert.ok(appendixActions().has(a), a);
  assert.ok(declared.has('operator') && declared.has('operator-login') && declared.has('operator-step-up'));
  const driver = /if \(!(\[[^\]]+\])\.includes\(action\)\) throw new Error\('PRACTICE_DRIVER_ACTION_REFUSED'\)/
    .exec(readFileSync('deploy/selfhost/practice/rehearsal.mjs', 'utf8'));
  assert.deepEqual(JSON.parse(driver[1].replaceAll("'", '"')), custodianActions);
});

test('class check: every documented step 7, 10-14 and README command parses with its real CLI and runs no superseded action', () => {
  const superseded = declaredSuperseded();
  for (const n of [7, 10, 11, 12, 14]) {
    const kinds = commandLines(section(n)).map((l) => checkCommand(l, superseded)).filter(Boolean);
    assert.ok(kinds.length >= 1, `runbook step ${n} documents at least one checked command`);
  }
  for (const n of [13]) commandLines(section(n)).forEach((l) => checkCommand(l, superseded));
  // Every command the runbook tells the operator to run, not only the from-zero steps.
  const operatorPart = runbook.slice(0, runbook.indexOf('## Appendix A.'));
  const all = commandLines(operatorPart).map((l) => checkCommand(l, superseded)).filter(Boolean);
  assert.ok(all.filter((k) => k === 'appendix').length >= 20, `appendix commands checked: ${all.length}`);
  const readmeKinds = commandLines(readme).map((l) => checkCommand(l, superseded)).filter(Boolean);
  for (const kind of ['custodian', 'generator']) assert.ok(readmeKinds.includes(kind), `README ${kind} command checked`);
  assert.equal(readmeKinds.filter((k) => k === 'generator').length, 2, 'README root and school commands');
  // The Appendix A root action is the real step-7 command: its argv parses too.
  const root = appendixDockerRuns(APPENDIX).find((r) => r.label === 'action');
  const args = root.items.slice(root.items.indexOf('/gen/gen-practice-release-root.mjs') + 1)
    .map((a) => Object.entries(SUBSTITUTE).reduce((acc, [k, v]) => acc.split(k).join(v), a));
  assert.equal(parseArgs(args)['boot-policy'], 'v4');
});

test('class check refuses planted drift: superseded or unknown actions, bare driver, bad parser argv, unknown placeholder', () => {
  const superseded = declaredSuperseded();
  for (const bad of [
    'node "$RUN/rehearsal.mjs" "$RUN" operator',
    'node "$RUN/rehearsal.mjs" "$RUN" operator-step-up',
    'node "$RUN/rehearsal.mjs" "$RUN" no-such-action',
    'node deploy/selfhost/practice/rehearsal.mjs "$RUN" provision-onboard',
    'node deploy/selfhost/practice/custodian-run.mjs preflight cohort',
    'node deploy/selfhost/practice/custodian-run.mjs preflight sections-12-15',
    'docker exec "${project}-practice-signer" node /gen/gen-practice-release-root.mjs school --out /out/root --tenant <returned-tenant> --school <returned-leaf>',
    'docker run -d x node /gen/gen-practice-release-root.mjs --backend /app/dist --out /out/root --instance "$project" --environment prod-x',
    'node deploy/selfhost/practice/first-school-smoke.mjs "$BASE_URL" "$SCHOOL_ID" "$SCHEMA_VARIANT_ID"',
    'node deploy/selfhost/practice/first-school-smoke.mjs "$BASE_URL" --tenant "$TENANT_GUESS" --school "$PROVISIONED_SCHOOL"',
    'docker compose --env-file /dev/null --project-name bp-v1b-20261127 --file ../compose.json up -d --wait backend',
    'docker compose --project-name bp-job-p-c4f1 --file ../compose.json exec -T backend true',
  ]) assert.throws(() => checkCommand(bad, superseded), undefined, bad);
  assert.equal(checkCommand('node "$RUN/rehearsal.mjs" "$RUN" lifecycle-state', superseded), 'appendix');
  assert.equal(checkCommand('echo hello', superseded), null);
});
