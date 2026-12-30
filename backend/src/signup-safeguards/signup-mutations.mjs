import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  symlinkSync,
} from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Mutation writes belong only to this fresh scratch copy, never the checkout or
// an existing migration. Every run uses the real checked-in tests and services.
const source = dirname(fileURLToPath(import.meta.url));
const root = join(source, '../..');
const scratch = mkdtempSync(join(process.env.TMPDIR, 'signup-mutations.'));
const target = join(scratch, 'src/signup-safeguards');
mkdirSync(join(scratch, 'src'), { recursive: true });
cpSync(source, target, { recursive: true });
symlinkSync(join(root, '../node_modules'), join(scratch, 'node_modules'));
symlinkSync(join(root, 'src/auth'), join(scratch, 'src/auth'));
const config = join(scratch, 'jest.json');
writeFileSync(
  config,
  JSON.stringify({
    rootDir: join(scratch, 'src'),
    testRegex: '.*\\.spec\\.ts$',
    testEnvironment: 'node',
    moduleFileExtensions: ['js', 'json', 'ts'],
    transform: {
      '^.+.(t|j)s$': [
        join(root, 'node_modules/ts-jest'),
        {
          tsconfig: join(root, 'tsconfig.json'),
        },
      ],
    },
    setupFiles: [join(root, 'test/support/api-replay-env.setup.ts')],
  }),
);
const budget = 'signup-budgets-progress.spec.ts';
const resume = 'signup-continuation-reaper.spec.ts';
const trial = 'signup-trial-postgres.spec.ts';
const mutations = [
  [
    'practice-boundary',
    'signup-safeguards.ports.ts',
    'if (!runtime.practice || runtime.releaseRestricted)',
    'if (false)',
    budget,
    'all registration and budget entry points',
  ],
  [
    'policy-positive-data',
    'signup-policy.helper.ts',
    'value < 1',
    'value < 0',
    budget,
    'validates positive bounded',
  ],
  [
    'four-dimension-budget',
    'signup-budgets.service.ts',
    '>= policy.limits[dimension]',
    '> policy.limits[dimension]',
    budget,
    'is durable across instances',
  ],
  [
    'reservation-replay-binding',
    'signup-budgets.service.ts',
    'replay.rows[0].fingerprint !== fingerprint',
    'false',
    budget,
    'reservation replay cannot',
  ],
  [
    'reservation-lifetime',
    'signup-budgets.service.ts',
    'replay.rows[0].expires_at > (await signupNow(sql))',
    'true',
    budget,
    'reservation replay cannot',
  ],
  [
    'owner-mailbox-proof',
    'signup-progress.helper.ts',
    'proof.mailboxDigest !== row.mailbox_digest',
    'false',
    budget,
    'confirm binds registration-specific',
  ],
  [
    'progress-cas',
    'signup-progress.service.ts',
    'row.revision !== input.revision',
    'false',
    budget,
    'progress CAS preserves',
  ],
  [
    'registration-deadline',
    'signup-progress.helper.ts',
    '(!row.tenant_id && row.expires_at <= now)',
    'false',
    budget,
    'missing, expired, completed',
  ],
  [
    'checkpoint-whitelist',
    'signup-progress.service.ts',
    'value.length > 200',
    'value.length > 2000',
    budget,
    'progress CAS preserves',
  ],
  [
    'database-school-scope',
    'signup-schema.spec-helper.sql',
    'AND tenant_id = NEW.tenant_id FOR KEY SHARE',
    'FOR KEY SHARE',
    budget,
    'database rejects a school',
  ],
  [
    'resume-single-use',
    'signup-continuation.service.ts',
    'AND consumed_at IS NULL',
    '',
    resume,
    'single use continuation resumes',
    true,
  ],
  [
    'resume-sibling-invalidation',
    'signup-continuation.service.ts',
    'SET invalidated_at = $2',
    'SET invalidated_at = CASE WHEN $2::timestamptz IS NOT NULL THEN NULL ELSE NULL END',
    resume,
    'sibling replacement invalidates',
  ],
  [
    'resume-expiry',
    'signup-continuation.service.ts',
    'AND expires_at > clock_timestamp()',
    '',
    resume,
    'malformed, absent and expired continuations',
    true,
  ],
  [
    'opaque-outage',
    'signup-continuation.service.ts',
    'return await this.issuePrivate(input);',
    'return await this.issuePrivate(input);',
    resume,
    'issuance and audit outages',
    false,
    true,
  ],
  [
    'reaper-school-retention',
    'signup-reaper.service.ts',
    "WHERE status = 'pending' AND tenant_id IS NULL AND school_id IS NULL",
    "WHERE status = 'pending'",
    resume,
    'school-bound pending progress survives',
  ],
  [
    'reaper-bounded-batch',
    'signup-reaper.service.ts',
    'LIMIT $1 FOR UPDATE SKIP LOCKED',
    'LIMIT ($1 + 100) FOR UPDATE SKIP LOCKED',
    resume,
    'bounded dry-run previews',
  ],
  [
    'reaper-dry-run',
    'signup-reaper.service.ts',
    'if (!input.dryRun)',
    'if (input.dryRun)',
    resume,
    'bounded dry-run previews',
  ],
  [
    'reaper-audit',
    'signup-reaper.service.ts',
    'await signupAudit(sql, action, row.id);',
    'void action;',
    resume,
    'bounded dry-run previews',
  ],
  [
    'operator-proof',
    'signup-trial.service.ts',
    'await this.operators.authorize({',
    'await Promise.resolve({',
    trial,
    'operator denial, blank reason',
  ],
  [
    'database-trial-eligibility',
    'signup-schema.spec-helper.sql',
    'IF EXISTS (SELECT 1 FROM public.signup_safeguard_trial_claims',
    'IF EXISTS (SELECT 1 FROM public.signup_safeguard_trial_claims WHERE false) AND EXISTS (SELECT 1 FROM public.signup_safeguard_trial_claims',
    trial,
    'database independently refuses repeated',
  ],
  [
    'sms-allowance',
    'signup-sms.helper.ts',
    'AND sms_used + $2 <= sms_allowance',
    '',
    trial,
    'SMS allowance is atomic',
  ],
  [
    'sms-request-binding',
    'signup-sms.helper.ts',
    'replay.rows[0].amount !== input.count',
    'false',
    trial,
    'SMS allowance is atomic',
  ],
  [
    'school-identity-required',
    'signup-trial.service.ts',
    '!binding.schoolIdentity.trim()',
    'false',
    trial,
    'trial requires a nonempty',
  ],
  [
    'postgres-rollback',
    'signup-postgres.helper.ts',
    "await client.query('ROLLBACK');",
    'void client;',
    trial,
    'Postgres adapter commits and releases',
  ],
  [
    'sms-tenant-school-write',
    'signup-sms.helper.ts',
    'AND tenant_id = $3 AND school_id = $4',
    'AND $3::uuid IS NOT NULL AND $4::uuid IS NOT NULL',
    trial,
    'SMS scope rejects a foreign',
  ],
  [
    'sms-tenant-school-replay',
    'signup-sms.helper.ts',
    'AND tenant_id = $2 AND school_id = $3',
    'AND $2::uuid IS NOT NULL AND $3::uuid IS NOT NULL',
    trial,
    'SMS scope rejects a foreign',
  ],
];
let detected = 0;
for (const [
  name,
  file,
  from,
  to,
  selector,
  pattern,
  all,
  opaque,
] of mutations) {
  const original = readFileSync(join(source, file), 'utf8');
  assert.ok(original.includes(from), `Mutation anchor missing: ${name}`);
  let mutated = all
    ? original.replaceAll(from, to)
    : original.replace(from, to);
  if (opaque) {
    mutated = mutated.replace(
      '} catch {\n      // Store/issuance/audit failures',
      '} catch (error) {\n      throw error;\n      // Store/issuance/audit failures',
    );
    assert.notEqual(mutated, original);
  }
  const path = join(target, file);
  writeFileSync(path, mutated);
  try {
    const memory = spawnSync(
      'python3',
      [
        join(
          process.env.HOME,
          'Library/Application Support/BrightPath/tools/workers/mem-guard.py',
        ),
        '--wait',
        '600',
      ],
      { encoding: 'utf8' },
    );
    assert.equal(memory.status, 0, memory.stdout);
    const command = [
      process.execPath,
      join(root, 'node_modules/jest/bin/jest.js'),
      '--config',
      config,
      '--maxWorkers=3',
      '--runTestsByPath',
      join(target, selector),
      '--testNamePattern',
      pattern,
      '--colors=false',
    ];
    const run = spawnSync('nice', ['-n', '10', ...command], {
      cwd: root,
      encoding: 'utf8',
      timeout: 120000,
      env: { ...process.env, NODE_PATH: join(root, 'node_modules/tslib') },
    });
    const output = run.stdout + run.stderr;
    writeFileSync(join(scratch, `${name}.log`), output);
    const summary = output
      .split('\n')
      .find((line) => /^Tests:\s+\d+ failed/.test(line));
    assert.ok(
      run.status !== 0 && summary,
      `Mutation not detected: ${name}; see ${scratch}/${name}.log`,
    );
    assert.ok(
      !/Cannot find module|SyntaxError:|error TS\d/.test(output),
      `Invalid mutation environment: ${name}`,
    );
    console.log(`MUTATION_EXPECTED_FAILURE ${name}: ${summary.trim()}`);
    detected += 1;
  } finally {
    writeFileSync(path, original);
  }
}
console.log(
  `PASS mutation falsifiers: ${detected}/${mutations.length} expected failing runs; scratch sources restored`,
);
console.log(`MUTATION_LOG_DIRECTORY=${scratch}`);
