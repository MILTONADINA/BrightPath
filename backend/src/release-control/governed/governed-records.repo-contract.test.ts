/**
 * Feature 55 GR-AC6: persistence on the replayed migration chain, through the
 * real Prisma client. Reads scripts/ and supabase/, so it is a repo-contract
 * suite (outside the canonical backend mount).
 */
import { spawn, ChildProcess } from 'child_process';
import { HttpException } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';
import { join } from 'path';
import { PrismaService } from '../../prisma/prisma.service';
import { ProviderCallbackAccountsService } from '../../integrations/governed-callback-accounts.service';
import { governedCallbackRoutes } from '../../integrations/governed-callback-routes.helper';
import { GovernedRecords } from './governed-records.service';

const ROOT = join(__dirname, '../../../..');
const TENANT = randomUUID();
const DRAFTER = randomUUID();
const APPROVER = randomUUID();

let child: ChildProcess;
let prisma: PrismaService;
let records: GovernedRecords;

const sql = <T = Record<string, unknown>>(text: string) =>
  prisma.$queryRawUnsafe<T[]>(text);
const refused = (text: string) =>
  expect(prisma.$executeRawUnsafe(text)).rejects.toThrow();
const code = async (promise: Promise<unknown>) => {
  try {
    await promise;
    return 'NO_REFUSAL';
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    return (error.getResponse() as { code: string }).code;
  }
};

beforeAll(async () => {
  child = spawn(
    process.execPath,
    [join(__dirname, 'testing/governed-pglite.server.mjs'), ROOT],
    { stdio: ['pipe', 'pipe', 'inherit'] },
  );
  const ready = await new Promise<{ port: number; failures: unknown[] }>(
    (resolve, reject) => {
      let buffer = '';
      child.once('exit', () => reject(new Error('PGlite server exited')));
      child.stdout?.on('data', (chunk: Buffer) => {
        buffer += chunk.toString('utf8');
        if (buffer.includes('\n'))
          resolve(JSON.parse(buffer.split('\n')[0]) as never);
      });
    },
  );
  expect(ready.failures).toEqual([]);
  prisma = new PrismaClient({
    adapter: new PrismaPg(
      {
        connectionString: `postgresql://postgres@127.0.0.1:${ready.port}/postgres`,
        max: 1,
      },
      { schema: 'public' },
    ),
  }) as unknown as PrismaService;
  records = new GovernedRecords(prisma);
  await prisma.$executeRawUnsafe(
    `INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ('${TENANT}', 'T', 'school', 't-${TENANT}', 'KE')`,
  );
}, 600_000);

afterAll(async () => {
  await prisma?.$disconnect();
  child?.stdin?.end();
});

const operators = { isNamedOperator: async () => true };

describe('GR-AC6 governed tables', () => {
  it('have row security on and grant client roles nothing', async () => {
    const tables = await sql<{
      relname: string;
      relrowsecurity: boolean;
      client: boolean;
    }>(`SELECT c.relname, c.relrowsecurity,
          has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')
          OR has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') AS client
        FROM pg_class c WHERE c.relname IN ('platform_record_drafts',
          'platform_record_publications', 'school_record_drafts', 'school_record_publications')`);
    expect(tables).toHaveLength(4);
    for (const t of tables)
      expect([t.relrowsecurity, t.client]).toEqual([true, false]);
  });

  it('J139 routes a published account and the database refuses changes and self-approval', async () => {
    await prisma.$executeRawUnsafe(
      `INSERT INTO public.provider_operation_contracts (provider_operation, contract_version, callback_class, algorithm, replay_window_seconds, payload_max_bytes)
       VALUES ('payment.fixture', 1, 'payment', 'hmac-sha256', 300, 1024)`,
    );
    const service = new ProviderCallbackAccountsService(
      prisma,
      records,
      operators,
    );
    const body = {
      providerOperation: 'payment.fixture',
      environment: 'sandbox' as const,
      providerAccountRef: 'acct-1',
      tenantId: TENANT,
      keyRefs: ['key-ref-1'],
      enabled: true,
    };
    const draft = await service.draft(DRAFTER, randomUUID(), body);
    expect(await code(service.publish(DRAFTER, randomUUID(), draft.id))).toBe(
      'GOVERNED_SELF_APPROVAL_REFUSED',
    );
    expect(await governedCallbackRoutes(prisma)('payment.fixture')).toEqual([]);
    await service.publish(APPROVER, randomUUID(), draft.id);
    await service.draft(DRAFTER, randomUUID(), { ...body, keyRefs: ['new'] });
    const routes = await governedCallbackRoutes(prisma)('payment.fixture');
    expect(routes.map((r) => r.keyRefs)).toEqual([['key-ref-1']]);
    await refused(`UPDATE public.platform_record_drafts SET version = 9`);
    await refused(`DELETE FROM public.platform_record_publications`);
    await refused(`TRUNCATE public.platform_record_drafts CASCADE`);
    await refused(
      `INSERT INTO public.platform_record_publications (draft_id, drafted_by, published_by, intent_id, request_digest)
       SELECT id, drafted_by, drafted_by, gen_random_uuid(), repeat('0', 64) FROM public.platform_record_drafts LIMIT 1`,
    );
  });
});
