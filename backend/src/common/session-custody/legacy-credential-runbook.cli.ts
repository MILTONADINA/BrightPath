import 'reflect-metadata';
import { Module, type INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { readFileSync } from 'node:fs';
import { PrismaModule } from '../../prisma/prisma.module';
import { DomainException } from '../errors/domain.exception';
import { ReceiptSecretRefusedError } from './evidence-receipt-filter.helper';
import { LegacyCredentialInventoryService } from './legacy-credential-inventory.service';
import { LegacyCredentialRehearsalService } from './legacy-credential-rehearsal.service';
import { SessionCustodyEvidenceRecorderService } from './session-custody-evidence-recorder.service';
import { SessionCustodyModule } from './session-custody.module';

/**
 * BPA-SESSION-CUSTODY operator runbook entry point (FR-007, FR-008, US-34.3;
 * spec API Requirements "(runbook) operator-run inventory + rehearsal").
 *
 *   node dist/common/session-custody/legacy-credential-runbook.cli.js <command> --operator <uuid> [options]
 *
 *   inventory              redacted legacy-credential inventory receipt
 *   rehearsal --steps F    ordered quarantine/removal rehearsal receipt (F: JSON)
 *   parameter-comparison   security-parameter comparison receipt
 *   custody-verdict --input F   receipt for a verify-session-custody-claims --json report
 *   common: --run-id <uuid> (idempotent per run id), --canary <text> (drill; repeatable)
 *
 * Nest standalone application context: NO HTTP route and no network listener
 * (the spec adds no tenant or public route). Exit codes: 0 recorded and green,
 * 1 refused, failed or recorded red (rehearsal not green), 2 usage. Output is a
 * JSON line of digests, counts and statuses; an error prints its code and the
 * offending field paths only, never a value.
 */
@Module({ imports: [PrismaModule, SessionCustodyModule] })
export class SessionCustodyRunbookModule {}

export const RUNBOOK_COMMANDS = [
  'inventory',
  'rehearsal',
  'parameter-comparison',
  'custody-verdict',
] as const;
type RunbookCommand = (typeof RUNBOOK_COMMANDS)[number];

export interface RunbookCliDependencies {
  createContext: () => Promise<INestApplicationContext>;
  out: (line: string) => void;
  err: (line: string) => void;
  readFile?: (path: string) => string;
}

interface ParsedArgs {
  command: RunbookCommand;
  operatorId: string;
  runId?: string;
  steps?: string;
  input?: string;
  canaries: string[];
}

const USAGE = `usage: legacy-credential-runbook <${RUNBOOK_COMMANDS.join('|')}> --operator <uuid> [--run-id <uuid>] [--steps file] [--input file] [--canary text]`;

export function parseRunbookArgs(argv: readonly string[]): ParsedArgs | null {
  const [command, ...rest] = argv;
  if (!(RUNBOOK_COMMANDS as readonly string[]).includes(command ?? ''))
    return null;
  const out: Partial<ParsedArgs> & { canaries: string[] } = {
    command: command as RunbookCommand,
    canaries: [],
  };
  for (let i = 0; i < rest.length; i += 2) {
    const [flag, value] = [rest[i], rest[i + 1]];
    if (value === undefined) return null;
    if (flag === '--operator') out.operatorId = value;
    else if (flag === '--run-id') out.runId = value;
    else if (flag === '--steps') out.steps = value;
    else if (flag === '--input') out.input = value;
    else if (flag === '--canary') out.canaries.push(value);
    else return null;
  }
  if (!out.operatorId) return null;
  if (out.command === 'rehearsal' && !out.steps) return null;
  if (out.command === 'custody-verdict' && !out.input) return null;
  return out as ParsedArgs;
}

function readJson(deps: RunbookCliDependencies, path: string): unknown {
  return JSON.parse((deps.readFile ?? ((p) => readFileSync(p, 'utf8')))(path));
}

async function dispatch(
  ctx: INestApplicationContext,
  args: ParsedArgs,
  deps: RunbookCliDependencies,
): Promise<{ result: Record<string, unknown>; green: boolean }> {
  const base = { operatorId: args.operatorId, runId: args.runId };
  if (args.command === 'inventory') {
    const r = await ctx
      .get(LegacyCredentialInventoryService)
      .run({ ...base, canaries: args.canaries });
    return {
      result: { receiptId: r.receiptId, digest: r.digest, receipt: r.receipt },
      green: true,
    };
  }
  if (args.command === 'rehearsal') {
    const raw = readJson(deps, args.steps as string) as
      { steps?: unknown } | unknown[];
    const steps = Array.isArray(raw) ? raw : (raw as { steps?: unknown }).steps;
    const r = await ctx.get(LegacyCredentialRehearsalService).record({
      ...base,
      steps: Array.isArray(steps) ? steps : [],
      canaries: args.canaries,
    });
    return {
      result: {
        receiptId: r.receiptId,
        digest: r.digest,
        ok: r.ok,
        verdict: r.receipt.verdict,
      },
      green: r.ok,
    };
  }
  const recorder = ctx.get(SessionCustodyEvidenceRecorderService);
  if (args.command === 'parameter-comparison') {
    const r = await recorder.recordParameterComparison(base);
    return {
      result: { receiptId: r.receiptId, digest: r.digest, custody: r.block },
      green: r.block.activationAllowed,
    };
  }
  const report = readJson(deps, args.input as string) as { verdicts?: unknown };
  const r = await recorder.recordCustodyVerdicts({
    ...base,
    verdicts: Array.isArray(report?.verdicts) ? report.verdicts : [],
  });
  return {
    result: { receiptId: r.receiptId, digest: r.digest, status: r.status },
    green: r.status !== 'REJECTED',
  };
}

function describe(error: unknown): string {
  if (error instanceof ReceiptSecretRefusedError) {
    return `CUSTODY.RECEIPT.REFUSED at ${error.findings.map((f) => f.path).join(', ')}`;
  }
  if (error instanceof DomainException)
    return `${error.code}: ${error.message}`;
  if (error instanceof SyntaxError)
    return 'CUSTODY.INPUT.INVALID: input file is not JSON';
  return error instanceof Error ? error.name : 'Error';
}

export async function runRunbookCli(
  argv: readonly string[],
  deps: RunbookCliDependencies,
): Promise<number> {
  const args = parseRunbookArgs(argv);
  if (!args) {
    deps.err(USAGE);
    return 2;
  }
  const ctx = await deps.createContext();
  try {
    const { result, green } = await dispatch(ctx, args, deps);
    deps.out(JSON.stringify({ command: args.command, ...result }));
    return green ? 0 : 1;
  } catch (error) {
    deps.err(`runbook ${args.command} refused: ${describe(error)}`);
    return 1;
  } finally {
    try {
      await ctx.close();
    } catch {
      deps.err(`warning: runbook ${args.command} context close failed`);
    }
  }
}

export function createRunbookContext(): Promise<INestApplicationContext> {
  return NestFactory.createApplicationContext(SessionCustodyRunbookModule, {
    logger: ['error', 'warn', 'log'],
  });
}

export interface RunbookMainDependencies extends RunbookCliDependencies {
  exit: (code: number) => void;
}

/** Process entry: runs the CLI and exits with its code; bootstrap errors exit 1. */
export function runbookMain(
  argv: readonly string[],
  deps: RunbookMainDependencies,
): Promise<void> {
  return runRunbookCli(argv, deps)
    .then((code) => deps.exit(code))
    .catch((error: unknown) => {
      deps.err(`runbook bootstrap failed: ${describe(error)}`);
      deps.exit(1);
    });
}

if (require.main === module) {
  void runbookMain(process.argv.slice(2), {
    createContext: createRunbookContext,
    out: (line) => console.log(line),
    err: (line) => console.error(line),
    exit: (code) => process.exit(code),
  });
}
