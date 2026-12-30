import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import {
  bootstrapFirstPlatformOperator,
  type BootstrapOutcome,
} from '../auth/role-grants/platform-operator-bootstrap.helper';
import type { PlatformGrantRoot } from '../auth/role-grants/platform-grant-revoke.helper';
import {
  writeLocalOperatorProfile,
  type LocalOperatorProfileDb,
} from '../auth/role-grants/local-operator-profile.helper';

/**
 * Local/ops CLI (BP-GRANT-BOOTSTRAP-*): write the FIRST platform-operator
 * grant. `node dist/cli/bootstrap-platform-operator.js --principal <uuid>
 * --reason "<text>" --i-understand-local-only [--database-url-env NAME]`.
 *
 * Grant-rewire review F6: no .env file is ever loaded implicitly. The target
 * database is named explicitly: the variable given by --database-url-env, or
 * DATABASE_URL already present in the environment. Its host must be loopback
 * or Docker-internal (host.docker.internal) unless BRIGHTPATH_ALLOW_BOOTSTRAP_HOST
 * names that EXACT host. The operator must also pass --i-understand-local-only.
 * The target profile must be active. A live provider subject with no row gets
 * one here (feature 21 OP-3); an unknown subject is refused.
 *
 * NEEDS OWNER: OWNER-GRANT-001 / OWNER-IDENTITY-001 do not name the bootstrap
 * ceremony, so this is the interim: it is never an HTTP route, it refuses in
 * any runtime that is not explicitly development or test (the same
 * release-restricted test the cron CLI uses) BEFORE a database client exists,
 * and it refuses once any live platform operator exists.
 *
 * Exit codes: 0 granted; 1 refused (restricted runtime, no local-only flag,
 * no explicit or non-local database, live operator exists, unknown or
 * inactive principal) or failed; 2 usage.
 */
export interface BootstrapCliDependencies {
  createClient: (databaseUrl: string) => {
    client: PlatformGrantRoot & LocalOperatorProfileDb;
    close: () => Promise<void>;
  };
  out: (line: string) => void;
  err: (line: string) => void;
  environment?: Readonly<Record<string, string | undefined>>;
}

function flag(argv: readonly string[], name: string): string | undefined {
  const at = argv.indexOf(name);
  return at >= 0 ? argv[at + 1] : undefined;
}

const REFUSALS: Record<
  Exclude<BootstrapOutcome, { ok: true }>['reason'],
  string
> = {
  BOOTSTRAP_ALREADY_USED:
    'refused: an operator grant or bootstrap audit already exists; bootstrap is one-time',
  LIVE_OPERATOR_EXISTS:
    'refused: a live platform operator already exists; further operators are not a bootstrap',
  OPERATOR_READ_INCOMPLETE:
    'refused: the platform operator grant read hit its row cap and cannot prove that no operator exists; the bootstrap stays closed',
  PRINCIPAL_NOT_FOUND: 'refused: no profile exists for that principal',
  PRINCIPAL_INACTIVE:
    'refused: that profile is disabled, archived or not active',
  INVALID_PRINCIPAL: 'refused: --principal must be a non-nil UUID',
};

const LOCAL_ONLY_FLAG = '--i-understand-local-only';
const ENV_NAME = /^[A-Z_][A-Z0-9_]*$/;
const LOOPBACK_OR_DOCKER = new Set([
  'localhost',
  '::1',
  '[::1]',
  'host.docker.internal',
]);

/** True for a loopback (127.0.0.0/8, ::1, localhost) or Docker-internal host. */
export function isLocalBootstrapHost(host: string): boolean {
  const h = host.toLowerCase();
  return LOOPBACK_OR_DOCKER.has(h) || /^127(?:\.\d{1,3}){3}$/.test(h);
}

/**
 * The explicitly named database URL, or a refusal line. Never reads a file.
 */
export function bootstrapDatabaseUrl(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): { url: string } | { refusal: string } {
  const named = flag(argv, '--database-url-env');
  if (
    argv.includes('--database-url-env') &&
    (!named || !ENV_NAME.test(named))
  ) {
    return {
      refusal: 'refused: --database-url-env must name an environment variable',
    };
  }
  const url = named ? env[named] : env.DATABASE_URL;
  if (!url) {
    return {
      refusal: named
        ? `refused: ${named} is not set in the environment`
        : 'refused: name the database explicitly (--database-url-env NAME, or DATABASE_URL in the environment); no .env file is read',
    };
  }
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return { refusal: 'refused: the database URL is not a valid URL' };
  }
  if (!host) return { refusal: 'refused: the database URL names no host' };
  const allowed = env.BRIGHTPATH_ALLOW_BOOTSTRAP_HOST;
  if (!isLocalBootstrapHost(host) && !(allowed && allowed === host)) {
    return {
      refusal:
        'refused: the database host is not loopback or Docker-internal; set BRIGHTPATH_ALLOW_BOOTSTRAP_HOST to that exact host to proceed',
    };
  }
  return { url };
}

export async function runBootstrapCli(
  argv: readonly string[],
  deps: BootstrapCliDependencies,
): Promise<number> {
  const principalId = flag(argv, '--principal');
  const reason = flag(argv, '--reason')?.trim();
  if (!principalId || !reason) {
    deps.err(
      `usage: bootstrap-platform-operator --principal <uuid> --reason "<text>" ${LOCAL_ONLY_FLAG} [--database-url-env NAME]`,
    );
    return 2;
  }
  const env = deps.environment ?? process.env;
  if (isReleaseRestrictedRuntime(env)) {
    deps.err(
      'refused: the platform-operator bootstrap runs only with NODE_ENV=development or test, never in a release runtime',
    );
    return 1;
  }
  if (!argv.includes(LOCAL_ONLY_FLAG)) {
    deps.err(
      `refused: pass ${LOCAL_ONLY_FLAG} to confirm this targets a local database`,
    );
    return 1;
  }
  const target = bootstrapDatabaseUrl(argv, env);
  if ('refusal' in target) {
    deps.err(target.refusal);
    return 1;
  }
  const { client, close } = deps.createClient(target.url);
  try {
    const input = { principalId, reason };
    let outcome = await bootstrapFirstPlatformOperator(client, input);
    // Every other refusal comes first, so a refused ceremony writes no row. The
    // second call locks the committed row, as for any operator (SEC-124).
    if (
      !outcome.ok &&
      outcome.reason === 'PRINCIPAL_NOT_FOUND' &&
      (await writeLocalOperatorProfile(client, principalId))
    ) {
      outcome = await bootstrapFirstPlatformOperator(client, input);
    }
    if (!outcome.ok) {
      deps.err(REFUSALS[outcome.reason]);
      return 1;
    }
    deps.out(JSON.stringify({ ok: true, grant_id: outcome.grantId }));
    return 0;
  } catch (error) {
    deps.err(
      `bootstrap failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    return 1;
  } finally {
    await close();
  }
}

/* istanbul ignore next -- process entry; runBootstrapCli carries the logic */
if (require.main === module) {
  void runBootstrapCli(process.argv.slice(2), {
    createClient: (databaseUrl) => {
      const pool = new Pool({ connectionString: databaseUrl, max: 1 });
      const prisma = new PrismaClient({
        adapter: new PrismaPg(pool, { schema: 'public' }),
      });
      return {
        client: prisma,
        close: async () => {
          await prisma.$disconnect();
          await pool.end();
        },
      };
    },
    out: (line) => console.log(line),
    err: (line) => console.error(line),
  }).then((code) => process.exit(code));
}
