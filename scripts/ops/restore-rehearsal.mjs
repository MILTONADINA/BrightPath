#!/usr/bin/env node
/**
 * Restore rehearsal CLI. See restore-rehearsal-core.mjs USAGE (--help) and
 * docs/ops/BACKUP_AND_RESTORE.md. The tool never reads DATABASE_URL or any
 * other connection setting: it can only talk to the container it starts.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import os from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  EXIT,
  parseArgs,
  parseTableRef,
  receiptFieldsMarkdown,
  USAGE,
} from './restore-rehearsal-core.mjs';
import { CONTAINER_LABEL, createDocker, runCommand, childEnv, RehearsalError, Supervisor } from './restore-rehearsal-runner.mjs';
import { dockerEndpointOrRefuse, rehearse, writeReceipt } from './restore-rehearsal-run.mjs';
import { buildSyntheticDump, removeArtifacts, writeArtifact } from './restore-rehearsal-synthetic.mjs';

const toolDir = dirname(fileURLToPath(import.meta.url));

function stamp(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
}

function loadExpectedCounts(file) {
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return { error: '--expect-counts: the file is missing or is not valid JSON' };
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { error: '--expect-counts: expected a JSON object {"schema.table": count}' };
  }
  const counts = {};
  for (const [key, value] of Object.entries(parsed)) {
    const ref = parseTableRef(key);
    if (!ref || !Number.isSafeInteger(value) || value < 0) {
      return { error: '--expect-counts: keys must be [schema.]table and values non-negative integers' };
    }
    counts[`${ref.schema}.${ref.table}`] = value;
  }
  return { counts };
}

function summary(receipt, receiptPath) {
  const lines = [`${receipt.outcome}  restore rehearsal  (${receipt.tool.name} ${receipt.tool.version})`];
  const a = receipt.artifact;
  lines.push(`  artifact      ${a.file_name}  ${a.ciphertext_bytes ?? '?'} bytes  sha256 ${a.ciphertext_sha256 ?? 'n/a'}`);
  lines.push(`  dump          ${a.sql_bytes ?? '?'} bytes SQL, ${a.create_table_statements ?? '?'} CREATE TABLE, at ${a.dump_at ?? 'unknown'} (${a.dump_at_source})`);
  lines.push(`  target        ${receipt.target.image}  [${receipt.target.parity}]  ${receipt.target.server_version ?? 'not started'}`);
  const v = receipt.verification;
  if (v.tables_total !== null) {
    lines.push(`  restored      ${v.tables_total} tables, ${v.rls_disabled_tables} without RLS, ${v.policies} policies, ledger head ${v.ledger_head ?? 'n/a'}`);
  }
  const r = receipt.restore;
  if (r.errors_total !== null) lines.push(`  diagnostics   ${r.errors_total} total, ${r.unexpected_error_count} unexpected`);
  if (receipt.rpo.observed_hours !== null) lines.push(`  RPO observed  ${receipt.rpo.observed_hours} h (target ${receipt.rpo.target_time})`);
  if (receipt.measured.total_seconds !== null) {
    lines.push(`  elapsed       ${receipt.measured.total_seconds} s total (integrity ${receipt.measured.integrity_seconds}, restore ${receipt.measured.restore_seconds ?? '-'}, verify ${receipt.measured.verify_seconds ?? '-'})`);
  }
  for (const failure of receipt.failures) lines.push(`  FAIL ${failure.code}: ${failure.message}`);
  if (receipt.cleanup.kept_container) lines.push(`  KEPT container ${receipt.cleanup.kept_container} (remove it: docker rm -f ${receipt.cleanup.kept_container})`);
  lines.push(`  receipt       ${receiptPath}`);
  return lines.join('\n');
}

async function selftest(options, env, supervisor) {
  const docker = createDocker({ env, supervisor });
  let imageInfo;
  try {
    await docker.serverVersion();
    await dockerEndpointOrRefuse(docker, options);
    imageInfo = await docker.imageInfo(options.image, { pull: options.pull });
  } catch (error) {
    if (supervisor.aborted) return { exitCode: EXIT.INTERRUPTED, message: 'interrupted', interrupted: true };
    return { exitCode: EXIT.ENVIRONMENT, message: error.message };
  }
  const gpg = await runCommand('gpg', ['--version'], { env: childEnv(env) }).catch(() => null);
  const useGpg = Boolean(gpg && gpg.code === 0);
  const dir = mkdtempSync(join(os.tmpdir(), 'bp-rehearsal-selftest-'));
  const fileName = `brightpath-backup-${new Date().toISOString().slice(0, 10)}.sql.gz${useGpg ? '.gpg' : ''}`;
  try {
    const synthetic = await buildSyntheticDump({ docker, image: options.image, imageInfo });
    const passphrase = useGpg ? randomBytes(18).toString('base64url') : null;
    const path = await writeArtifact({ sql: synthetic.sql, dir, fileName, passphrase, env });
    const runOptions = {
      ...options,
      dump: path,
      decrypt: useGpg ? 'gpg' : 'none',
      passphraseEnv: useGpg ? 'BP_REHEARSAL_SELFTEST_PASSPHRASE' : null,
      sentinels: [{ schema: 'public', table: 'tenants', minRows: 3 }],
      expectedCounts: synthetic.expected.counts,
      operator: options.operator ?? 'selftest',
    };
    const result = await rehearse(runOptions, {
      env: { ...env, BP_REHEARSAL_SELFTEST_PASSPHRASE: passphrase ?? '' },
      toolDir,
      supervisor,
    });
    return result;
  } catch (error) {
    // The synthetic build failed or was interrupted; its own finally block has
    // already removed the container it started.
    if (supervisor.aborted) return { exitCode: EXIT.INTERRUPTED, message: 'interrupted', interrupted: true };
    if (error instanceof RehearsalError) return { exitCode: EXIT.ENVIRONMENT, message: error.message };
    throw error;
  } finally {
    removeArtifacts(dir, [fileName]);
  }
}

export async function main(argv, env = process.env, io = { out: (t) => process.stdout.write(t), err: (t) => process.stderr.write(t) }) {
  const parsed = parseArgs(argv, env);
  if (!parsed.ok) {
    for (const message of parsed.errors) io.err(`error: ${message}\n`);
    io.err('run with --help for usage\n');
    return EXIT.USAGE;
  }
  const { options } = parsed;
  if (options.help) {
    io.out(USAGE);
    return EXIT.PASS;
  }
  if (options.printReceiptFields) {
    io.out(`${receiptFieldsMarkdown()}\n`);
    return EXIT.PASS;
  }
  if (!options.selftest) {
    let stats = null;
    try {
      stats = statSync(options.dump);
    } catch {
      /* reported below */
    }
    if (!stats || !stats.isFile()) {
      io.err('error: --dump does not name a readable file\n');
      return EXIT.USAGE;
    }
  }
  if (options.expectCountsFile) {
    const loaded = loadExpectedCounts(options.expectCountsFile);
    if (loaded.error) {
      io.err(`error: ${loaded.error}\n`);
      return EXIT.USAGE;
    }
    options.expectedCounts = loaded.counts;
  }
  const receiptPath = resolve(options.receipt ?? `restore-rehearsal-${options.selftest ? 'selftest-' : 'receipt-'}${stamp()}.json`);
  if (existsSync(receiptPath)) {
    io.err('error: the receipt path already exists; receipts are never overwritten\n');
    return EXIT.USAGE;
  }

  const supervisor = new Supervisor();
  // `on`, not `once`: a second signal during cleanup must not fall through to
  // Node's default (which would end the process with the container still up).
  let announced = false;
  const onSignal = (name) => () => {
    supervisor.abort();
    if (!announced) {
      announced = true;
      io.err(`${name}: stopping; the target container is removed before this exits (further signals are ignored until then)\n`);
    }
  };
  const onInt = onSignal('SIGINT');
  const onTerm = onSignal('SIGTERM');
  process.on('SIGINT', onInt);
  process.on('SIGTERM', onTerm);

  let result;
  try {
    result = options.selftest
      ? await selftest(options, env, supervisor)
      : await rehearse(options, { env, toolDir, supervisor });
  } finally {
    process.removeListener('SIGINT', onInt);
    process.removeListener('SIGTERM', onTerm);
  }

  if (!result.receipt) {
    io.err(`error: ${result.message}\n`);
    return result.interrupted ? EXIT.INTERRUPTED : result.exitCode;
  }
  try {
    writeReceipt(receiptPath, result.receipt);
  } catch {
    io.err('warning: the receipt could not be written; printing it instead\n');
    io.out(`${JSON.stringify(result.receipt, null, 2)}\n`);
  }
  if (result.leftover) {
    io.err(
      `warning: the container ${result.leftover} could not be confirmed removed and may still hold the restored data in memory.\n` +
        `         remove it:        docker rm -f ${result.leftover}\n` +
        `         list leftovers:   docker ps -a --filter label=${CONTAINER_LABEL}\n`,
    );
  }
  if (options.json) {
    io.out(`${JSON.stringify(result.receipt, null, 2)}\n`);
    io.err(`${summary(result.receipt, receiptPath)}\n`);
  } else io.out(`${summary(result.receipt, receiptPath)}\n`);
  return result.exitCode;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (error) => {
      process.stderr.write(`error: unexpected failure (${error?.code ?? error?.name ?? 'error'})\n`);
      process.exitCode = EXIT.FAIL;
    },
  );
}
