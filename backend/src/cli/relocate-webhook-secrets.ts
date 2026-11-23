import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { EncryptionService } from '../common/encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  WebhookSecretMigrationService,
  type WebhookSecretMigrationReport,
} from '../queues/webhook-secret-migration.service';
import { bootstrapDatabaseUrl } from './bootstrap-platform-operator';

/**
 * Local/ops CLI (feature 76 migration step 2, BP-BLUEPRINT-0462-001): move a
 * tenant's stored plaintext webhook `secret` values into encrypted
 * `webhook_signing_keys` rows and strip the field from the settings JSON.
 *
 * `node dist/cli/relocate-webhook-secrets.js --tenant <uuid> [--tenant <uuid>]
 *  --i-understand-local-only [--database-url-env NAME]`
 *
 * It follows the existing one-shot pattern (bootstrap-platform-operator): no
 * .env file is read, the database is named explicitly and must be loopback or
 * Docker-internal, and the runtime must be development or test. Each tenant is
 * migrated inside its own transaction, so one failure does not roll back
 * another tenant's already-committed work.
 *
 * Exit codes: 0 all tenants migrated (or already clean); 1 refused or failed;
 * 2 usage.
 */
export interface RelocateWebhookSecretsCliDependencies {
  createClient: (databaseUrl: string) => {
    client: PrismaService;
    close: () => Promise<void>;
  };
  out: (line: string) => void;
  err: (line: string) => void;
  environment?: Readonly<Record<string, string | undefined>>;
}

const LOCAL_ONLY_FLAG = '--i-understand-local-only';

function tenantsNamed(argv: readonly string[]): string[] {
  const named: string[] = [];
  argv.forEach((arg, index) => {
    if (arg === '--tenant' && argv[index + 1]) named.push(argv[index + 1]);
  });
  return named;
}

export async function runRelocateWebhookSecretsCli(
  argv: readonly string[],
  deps: RelocateWebhookSecretsCliDependencies,
): Promise<number> {
  const tenants = tenantsNamed(argv);
  if (tenants.length === 0) {
    deps.err(
      `usage: relocate-webhook-secrets --tenant <uuid> [--tenant <uuid>] ${LOCAL_ONLY_FLAG} [--database-url-env NAME]`,
    );
    return 2;
  }
  const env = deps.environment ?? process.env;
  if (isReleaseRestrictedRuntime(env)) {
    deps.err(
      'refused: the webhook-secret relocation runs only with NODE_ENV=development or test, never in a release runtime',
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
  const service = new WebhookSecretMigrationService(
    client,
    new EncryptionService(),
  );
  try {
    for (const tenantId of tenants) {
      const report: WebhookSecretMigrationReport =
        await service.relocateTenant(tenantId);
      deps.out(JSON.stringify({ ok: true, ...report }));
    }
    return 0;
  } catch (error) {
    deps.err(
      `relocation failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    return 1;
  } finally {
    await close();
  }
}

/* istanbul ignore next -- process entry; runRelocateWebhookSecretsCli carries the logic */
if (require.main === module) {
  void runRelocateWebhookSecretsCli(process.argv.slice(2), {
    createClient: (databaseUrl) => {
      const pool = new Pool({ connectionString: databaseUrl, max: 1 });
      const prisma = new PrismaClient({
        adapter: new PrismaPg(pool, { schema: 'public' }),
      });
      return {
        client: prisma as unknown as PrismaService,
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
