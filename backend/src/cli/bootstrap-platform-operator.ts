import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import {
  bootstrapFirstPlatformOperator,
  type BootstrapOutcome,
} from '../auth/role-grants/platform-operator-bootstrap.helper';
import type { PlatformGrantRoot } from '../auth/role-grants/platform-grant-revoke.helper';

/**
 * Local/ops CLI (BP-GRANT-BOOTSTRAP-*): write the FIRST platform-operator
 * grant. `node dist/cli/bootstrap-platform-operator.js --principal <uuid>
 * --reason "<text>"`.
 *
 * NEEDS OWNER: OWNER-GRANT-001 / OWNER-IDENTITY-001 do not name the bootstrap
 * ceremony, so this is the interim: it is never an HTTP route, it refuses in
 * any runtime that is not explicitly development or test (the same
 * release-restricted test the cron CLI uses) BEFORE a database client exists,
 * and it refuses once any live platform operator exists.
 *
 * Exit codes: 0 granted; 1 refused (restricted runtime, live operator exists,
 * unknown principal) or failed; 2 usage.
 */
export interface BootstrapCliDependencies {
  createClient: () => { client: PlatformGrantRoot; close: () => Promise<void> };
  out: (line: string) => void;
  err: (line: string) => void;
  environment?: Readonly<Record<string, string | undefined>>;
}

function flag(argv: readonly string[], name: string): string | undefined {
  const at = argv.indexOf(name);
  return at >= 0 ? argv[at + 1] : undefined;
}

const REFUSALS: Record<Exclude<BootstrapOutcome, { ok: true }>['reason'], string> = {
  LIVE_OPERATOR_EXISTS:
    'refused: a live platform operator already exists; further operators are not a bootstrap',
  PRINCIPAL_NOT_FOUND: 'refused: no profile exists for that principal',
  PRINCIPAL_INACTIVE: 'refused: that profile is disabled, archived or not active',
  INVALID_PRINCIPAL: 'refused: --principal must be a non-nil UUID',
};

export async function runBootstrapCli(
  argv: readonly string[],
  deps: BootstrapCliDependencies,
): Promise<number> {
  const principalId = flag(argv, '--principal');
  const reason = flag(argv, '--reason')?.trim();
  if (!principalId || !reason) {
    deps.err('usage: bootstrap-platform-operator --principal <uuid> --reason "<text>"');
    return 2;
  }
  if (isReleaseRestrictedRuntime(deps.environment ?? process.env)) {
    deps.err(
      'refused: the platform-operator bootstrap runs only with NODE_ENV=development or test, never in a release runtime',
    );
    return 1;
  }
  const { client, close } = deps.createClient();
  try {
    const outcome = await bootstrapFirstPlatformOperator(client, { principalId, reason });
    if (!outcome.ok) {
      deps.err(REFUSALS[outcome.reason]);
      return 1;
    }
    deps.out(JSON.stringify({ ok: true, grant_id: outcome.grantId }));
    return 0;
  } catch (error) {
    deps.err(`bootstrap failed: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  } finally {
    await close();
  }
}

/* istanbul ignore next -- process entry; runBootstrapCli carries the logic */
if (require.main === module) {
  runBootstrapCli(process.argv.slice(2), {
    createClient: () => {
      const prisma = new PrismaClient();
      return { client: prisma as unknown as PlatformGrantRoot, close: () => prisma.$disconnect() };
    },
    out: (line) => console.log(line),
    err: (line) => console.error(line),
  }).then((code) => process.exit(code));
}
