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
import { WebhookRetentionPoliciesService } from '../../queues/governed-webhook-retention.service';
import { JobRetentionPoliciesService } from '../../queues/governed-job-retention.service';
import { currentRetentionPolicy } from '../../queues/webhook-retention.helper';
import { hasBlockingHold } from '../../files/usage/files-cleanup.helper';
import { legacyBytesHeld } from '../../files/usage/files-legacy-hold.helper';
import { EvidenceHoldsService } from '../../files/usage/governed-evidence-holds.service';
import { OperationCatalogueEntriesService } from '../governed-operation-catalogue.service';
import { governedKcseRows } from '../../analytics/governed-kcse-rows.helper';
import { KcseResultsService } from '../../analytics/governed-kcse-results.service';

const ROOT = join(__dirname, '../../../..');
const TENANT = randomUUID();
const DRAFTER = randomUUID();
const APPROVER = randomUUID();

let child: ChildProcess;
let prisma: PrismaService;
let records: GovernedRecords;

const sql = <T = Record<string, unknown>>(text: string) =>
  prisma.$queryRawUnsafe<T[]>(text);
/**
 * The statement must be refused by the database, for the stated reason. The
 * socket server drops the connection some time after an error, so wait and let
 * throwaway queries take that loss before the next real one.
 */
const refused = async (text: string, reason: RegExp) => {
  await expect(prisma.$executeRawUnsafe(text)).rejects.toThrow(reason);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    await prisma.$queryRawUnsafe('SELECT 1').catch(() => undefined);
  }
};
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
        if (buffer.includes('\n')) resolve(JSON.parse(buffer.split('\n')[0]));
      });
    },
  );
  expect(ready.failures).toEqual([]);
  const client = new PrismaClient({
    adapter: new PrismaPg(
      {
        connectionString: `postgresql://postgres@127.0.0.1:${ready.port}/postgres`,
        max: 1,
      },
      { schema: 'public' },
    ),
  });
  prisma = Object.assign(client, {
    onModuleInit: () => Promise.resolve(),
    onModuleDestroy: () => Promise.resolve(),
  });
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
// The whole chain is replayed and each refused statement is followed by a wait.
jest.setTimeout(60_000);

describe('b1229 governed records decide from typed columns', () => {
  const columns = (table: string) =>
    sql<{ column_name: string; is_nullable: string; data_type: string }>(
      `SELECT column_name, is_nullable, data_type FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = '${table}'`,
    );

  it('no governed record table holds JSON', async () => {
    const json = await sql<{ table_name: string }>(
      `SELECT table_name FROM information_schema.columns
       WHERE table_schema = 'public' AND data_type IN ('json', 'jsonb')
         AND (table_name LIKE 'governed\\_%' OR table_name LIKE '%record\\_drafts')`,
    );
    expect(json).toEqual([]);
  });

  it('a callback route carries its tenant as a required column', async () => {
    for (const table of [
      'governed_callback_account_drafts',
      'governed_callback_account_publications',
      'governed_callback_account_schools',
    ]) {
      const tenant = (await columns(table)).filter(
        (c) => c.column_name === 'tenant_id',
      );
      expect([table, tenant.map((c) => c.is_nullable)]).toEqual([
        table,
        ['NO'],
      ]);
    }
  });

  it('refuses a platform draft that has no typed record', async () => {
    await refused(
      `INSERT INTO public.platform_record_drafts (family, record_key, version, drafted_by, intent_id, request_digest)
       VALUES ('webhook_retention', 'bare', 1, '${DRAFTER}', gen_random_uuid(), repeat('0', 64))`,
      /GOVERNED_RECORD.CONTENT_MISSING/,
    );
  });

  it('refuses a school draft that has no typed record', async () => {
    const school = randomUUID();
    await prisma.$executeRawUnsafe(
      `INSERT INTO public.organizations (id, tenant_id, name, type) VALUES ('${school}', '${TENANT}', 'S', 'group')`,
    );
    await refused(
      `INSERT INTO public.school_record_drafts (tenant_id, organization_id, family, record_key, version, drafted_by, intent_id, request_digest)
       VALUES ('${TENANT}', '${school}', 'evidence_hold', 'bare', 1, '${DRAFTER}', gen_random_uuid(), repeat('0', 64))`,
      /GOVERNED_RECORD.CONTENT_MISSING/,
    );
  });

  it('keeps one intent id to one draft across the platform and callback tables', async () => {
    const intent = randomUUID();
    const service = new ProviderCallbackAccountsService(
      prisma,
      records,
      operators,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO public.provider_operation_contracts (provider_operation, contract_version, callback_class, algorithm, replay_window_seconds, payload_max_bytes)
       VALUES ('payment.intent', 1, 'payment', 'hmac-sha256', 300, 1024)`,
    );
    await service.draft(DRAFTER, intent, {
      providerOperation: 'payment.intent',
      environment: 'sandbox',
      providerAccountRef: 'acct-i',
      tenantId: TENANT,
      keyRefs: ['key-ref-1'],
      enabled: true,
    });
    const jobs = new JobRetentionPoliciesService(records, operators);
    expect(
      await code(
        jobs.draft(DRAFTER, intent, {
          queue: 'intent',
          completedRetentionDays: 4,
          terminalRetentionDays: 8,
          effectiveAt: '2020-01-01T00:00:00Z',
          reason: 'synthetic',
        }),
      ),
    ).toBe('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
  });
});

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
          'platform_record_publications', 'school_record_drafts', 'school_governed_record_publications',
          'governed_catalogue_entry_fields', 'governed_webhook_retention_fields',
          'governed_job_retention_fields', 'governed_callback_account_drafts',
          'governed_callback_account_publications', 'governed_callback_account_schools',
          'governed_evidence_hold_fields', 'governed_exam_result_fields')`);
    expect(tables).toHaveLength(12);
    for (const t of tables)
      expect([t.relrowsecurity, t.client]).toEqual([true, false]);
  });

  it('refuses a school record that pairs a school with another tenant', async () => {
    const other = randomUUID();
    await prisma.$executeRawUnsafe(
      `INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ('${other}', 'O', 'school', 'o-${other}', 'KE')`,
    );
    const school = randomUUID();
    await prisma.$executeRawUnsafe(
      `INSERT INTO public.organizations (id, tenant_id, name, type) VALUES ('${school}', '${other}', 'S', 'group')`,
    );
    await refused(
      `INSERT INTO public.school_record_drafts (tenant_id, organization_id, family, record_key, version, drafted_by, intent_id, request_digest)
       VALUES ('${TENANT}', '${school}', 'evidence_hold', 'k', 1, '${DRAFTER}', gen_random_uuid(), repeat('0', 64))`,
      /school_record_drafts_school_fk/,
    );
  });

  it('J163 writes a hold the purge reads; the release is its one permitted change', async () => {
    const school = randomUUID();
    const file = randomUUID();
    await prisma.$executeRawUnsafe(
      `INSERT INTO public.organizations (id, tenant_id, name, type) VALUES ('${school}', '${TENANT}', 'S', 'group')`,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO public.file_objects (id, tenant_id, organization_id, server_path, purpose, bytes, checksum, content_type, created_by)
       VALUES ('${file}', '${TENANT}', '${school}', 'p/${file}', 'document', 1, repeat('a', 64), 'application/pdf', '${DRAFTER}')`,
    );
    const scope = { tenantId: TENANT, organizationId: school };
    const service = new EvidenceHoldsService(prisma, records, {
      canDraft: async () => true,
      isNamedApprover: async () => true,
    });
    const publish = async (action: 'PLACE' | 'RELEASE') => {
      const draft = await service.draft(scope, DRAFTER, randomUUID(), {
        organizationId: school,
        action,
        targetType: 'file_object',
        targetId: file,
        holdRef: 'case-1',
        purpose: 'inquiry',
        legalHold: false,
      });
      await service.publish(scope, APPROVER, randomUUID(), draft.id);
    };
    const blocked = () =>
      prisma.$transaction((tx) =>
        hasBlockingHold(tx, {
          id: file,
          tenant_id: TENANT,
          organization_id: school,
          state: 'RESERVED',
          server_path: `p/${file}`,
          purpose: 'document',
          checksum: 'a'.repeat(64),
        }),
      );
    await publish('PLACE');
    expect(await blocked()).toBe(true);
    await publish('RELEASE');
    expect(await blocked()).toBe(false);
    expect((await service.list(scope, DRAFTER, {})).items).toHaveLength(2);
    await refused(`DELETE FROM public.evidence_holds`, /no_delete/);
    await refused(`DELETE FROM public.school_record_drafts`, /append-only/);
    await refused(
      `UPDATE public.school_governed_record_publications SET published_by = drafted_by`,
      /append-only/,
    );
  });

  it('GR-11 to GR-13 the hold check, the row locks and the indeterminate refusal run on the schema', async () => {
    const school = randomUUID();
    const record = randomUUID();
    const file = randomUUID();
    const message = randomUUID();
    const conversation = randomUUID();
    const path = `${TENANT}/document/${record}.pdf`;
    for (const statement of [
      `INSERT INTO public.organizations (id, tenant_id, name, type) VALUES ('${school}', '${TENANT}', 'S', 'group')`,
      `INSERT INTO public.file_records (id, tenant_id, organization_id, path, file_name) VALUES ('${record}', '${TENANT}', '${school}', '${path}', 'a.pdf')`,
      `INSERT INTO public.file_objects (id, tenant_id, organization_id, server_path, purpose, bytes, checksum, content_type, created_by)
       VALUES ('${file}', '${TENANT}', '${school}', 'q/${file}', 'document', 1, repeat('a', 64), 'application/pdf', '${DRAFTER}')`,
      `INSERT INTO auth.users (id, email) VALUES ('${DRAFTER}', 'd@example.test') ON CONFLICT DO NOTHING`,
      `INSERT INTO public.profiles (id, tenant_id, organization_id, email) VALUES ('${DRAFTER}', '${TENANT}', '${school}', 'd@example.test') ON CONFLICT (id) DO UPDATE SET tenant_id = '${TENANT}', organization_id = '${school}'`,
      `INSERT INTO public.conversations (id, tenant_id, created_by) VALUES ('${conversation}', '${TENANT}', '${DRAFTER}')`,
      `INSERT INTO public.conversation_messages (id, tenant_id, conversation_id, sender_id, content) VALUES ('${message}', '${TENANT}', '${conversation}', '${DRAFTER}', 'm')`,
    ])
      await prisma.$executeRawUnsafe(statement);
    const scope = { tenantId: TENANT, organizationId: school };
    const service = new EvidenceHoldsService(prisma, records, {
      canDraft: async () => true,
      isNamedApprover: async () => true,
    });
    const place = async (
      targetType: 'file_record' | 'file_object' | 'conversation_message',
      targetId: string,
    ) => {
      const draft = await service.draft(scope, DRAFTER, randomUUID(), {
        organizationId: school,
        action: 'PLACE',
        targetType,
        targetId,
        holdRef: 'case-1',
        purpose: 'inquiry',
        legalHold: false,
      });
      return service.publish(scope, APPROVER, randomUUID(), draft.id);
    };
    const held = () =>
      prisma.$transaction((tx) => legacyBytesHeld(tx, TENANT, [path]));
    expect(await held()).toBe(false);
    await place('file_record', record);
    expect(await held()).toBe(true);
    await place('conversation_message', message);
    await prisma.$executeRawUnsafe(
      `INSERT INTO public.file_cleanup_attempts (object_id, tenant_id, organization_id, claim_token, outcome, observed_state, observed_checksum, lease_expires_at, completed_at)
       VALUES ('${file}', '${TENANT}', '${school}', gen_random_uuid(), 'INDETERMINATE', 'EXPIRED', repeat('a', 64), now(), now())`,
    );
    expect(await code(place('file_object', file))).toBe(
      'EVIDENCE_HOLD_CLEANUP_INDETERMINATE',
    );
  });

  it('J198 and J202 publish the policy rows the purges read; none is seeded', async () => {
    const count = () =>
      sql<{
        n: number;
      }>(`SELECT (SELECT count(*) FROM public.webhook_retention_policies)::int
        + (SELECT count(*) FROM public.job_retention_policies)::int AS n`);
    expect((await count())[0].n).toBe(0);
    const webhooks = new WebhookRetentionPoliciesService(records, operators);
    const first = await webhooks.draft(DRAFTER, randomUUID(), {
      outboxRetentionDays: 3,
      historyRetentionDays: 9,
      decisionRef: 'synthetic',
    });
    await webhooks.publish(APPROVER, randomUUID(), first.id);
    expect(await currentRetentionPolicy(prisma)).toMatchObject({ version: 1 });
    const jobs = new JobRetentionPoliciesService(records, operators);
    const job = await jobs.draft(DRAFTER, randomUUID(), {
      queue: 'report',
      completedRetentionDays: 4,
      terminalRetentionDays: 8,
      effectiveAt: '2020-01-01T00:00:00Z',
      reason: 'synthetic',
    });
    await jobs.publish(APPROVER, randomUUID(), job.id);
    expect((await count())[0].n).toBe(2);
    await refused(
      `UPDATE public.webhook_retention_policies SET history_retention_days = 1`,
      /append-only/,
    );
    await refused(`DELETE FROM public.job_retention_policies`, /append-only/);
  });

  it('J116 reads a published result for its own tenant and year only', async () => {
    const [school] = await sql<{ id: string }>(
      `SELECT id FROM public.organizations WHERE tenant_id = '${TENANT}' LIMIT 1`,
    );
    const student = randomUUID();
    const subject = randomUUID();
    await prisma.$executeRawUnsafe(
      `INSERT INTO public.students (id, tenant_id, organization_id, admission_number, first_name, last_name)
       VALUES ('${student}', '${TENANT}', '${school.id}', 'A1', 'Test', 'Learner')`,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO public.subjects (id, tenant_id, name, code) VALUES ('${subject}', '${TENANT}', 'S', 'S1')`,
    );
    const scope = { tenantId: TENANT, organizationId: school.id };
    const service = new KcseResultsService(prisma, records, {
      canDraft: async () => true,
      isNamedApprover: async () => true,
    });
    const draft = await service.draft(scope, DRAFTER, randomUUID(), {
      organizationId: school.id,
      action: 'RECORD',
      studentId: student,
      subjectId: subject,
      year: 2030,
      points: 7,
    });
    const read = (tenant: string, year: number) =>
      governedKcseRows(prisma)(tenant, year).then((r) => r.rows.length);
    expect(await read(TENANT, 2030)).toBe(0);
    await service.publish(scope, APPROVER, randomUUID(), draft.id);
    expect(await read(TENANT, 2030)).toBe(1);
    expect(await read(TENANT, 2029)).toBe(0);
    expect(await read(randomUUID(), 2030)).toBe(0);
  });

  it('J170 inserts the compiled entry, which stays immutable', async () => {
    const service = new OperationCatalogueEntriesService(
      prisma,
      records,
      operators,
      {
        describe: async () => ({
          operationClass: 'BUSINESS_HTTP',
          artifactMember: 'backend',
          binding: 'GET /api/v1/fixture',
          requirementId: 'BP-FIXTURE-001',
          acceptanceIds: ['BP-FIXTURE-AC-001'],
          scopeKind: 'TENANT',
          dataClass: 'SYNTHETIC',
          effectClass: 'NONE',
          authnClass: 'SESSION',
          dependencies: [],
          gates: [],
          auditPolicy: 'none',
          recoveryPath: 'none',
          digest: 'sha256:fixture',
        }),
      },
    );
    const draft = await service.draft(DRAFTER, randomUUID(), {
      catalogueOperationId: 'fixture.read',
    });
    await service.publish(APPROVER, randomUUID(), draft.id);
    await refused(
      `DELETE FROM public.release_operation_catalogue`,
      /append-only/,
    );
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
    for (const table of ['drafts', 'publications']) {
      await refused(
        `DELETE FROM public.governed_callback_account_${table}`,
        /append-only/,
      );
    }
    await refused(
      `UPDATE public.governed_callback_account_drafts SET version = 9`,
      /append-only/,
    );
    await refused(
      `TRUNCATE public.governed_callback_account_drafts CASCADE`,
      /append-only/,
    );
    await refused(
      `INSERT INTO public.governed_callback_account_publications (draft_id, tenant_id, drafted_by, published_by, intent_id, request_digest)
       SELECT id, tenant_id, drafted_by, drafted_by, gen_random_uuid(), repeat('0', 64) FROM public.governed_callback_account_drafts
       WHERE id NOT IN (SELECT draft_id FROM public.governed_callback_account_publications) LIMIT 1`,
      /two_people/,
    );
    for (const table of ['drafts', 'publications']) {
      await refused(
        `DELETE FROM public.platform_record_${table}`,
        /append-only/,
      );
    }
    await refused(
      `TRUNCATE public.platform_record_drafts CASCADE`,
      /append-only/,
    );
  });
});

describe('b1229 every governed table stays append-only', () => {
  const TABLES = [
    'platform_record_drafts',
    'platform_record_publications',
    'governed_catalogue_entry_fields',
    'governed_webhook_retention_fields',
    'governed_job_retention_fields',
    'governed_callback_account_drafts',
    'governed_callback_account_publications',
    'governed_callback_account_schools',
    'school_record_drafts',
    'school_governed_record_publications',
    'governed_evidence_hold_fields',
    'governed_exam_result_fields',
  ];
  const webhook = () =>
    new WebhookRetentionPoliciesService(records, operators).draft(
      DRAFTER,
      randomUUID(),
      {
        outboxRetentionDays: 3,
        historyRetentionDays: 9,
        decisionRef: 'synthetic',
      },
    );

  it('each table refuses update, delete and truncate by trigger', async () => {
    const triggers = await sql<{ name: string }>(
      `SELECT tgname AS name FROM pg_trigger WHERE NOT tgisinternal`,
    );
    const names = triggers.map((t) => t.name);
    for (const table of TABLES) {
      expect(names).toEqual(
        expect.arrayContaining([
          `${table}_append_only`,
          `${table}_no_truncate`,
        ]),
      );
    }
  });

  it('refuses a change to a typed value and to a platform draft', async () => {
    await webhook();
    await refused(
      `UPDATE public.governed_webhook_retention_fields SET history_retention_days = 1`,
      /append-only/,
    );
    await refused(
      `UPDATE public.platform_record_drafts SET version = 9`,
      /append-only/,
    );
  });

  it('refuses a platform publication by its own drafter', async () => {
    const { id } = await webhook();
    await refused(
      `INSERT INTO public.platform_record_publications (draft_id, drafted_by, published_by, intent_id, request_digest)
       VALUES ('${id}', '${DRAFTER}', '${DRAFTER}', gen_random_uuid(), repeat('0', 64))`,
      /two_people/,
    );
  });

  it('the database keeps one intent id to one draft and one publication', async () => {
    const [draft] = await sql<{ intent_id: string }>(
      `SELECT intent_id FROM public.governed_callback_account_drafts LIMIT 1`,
    );
    await refused(
      `INSERT INTO public.platform_record_drafts (family, record_key, version, drafted_by, intent_id, request_digest)
       VALUES ('webhook_retention', 'reuse', 1, '${DRAFTER}', '${draft.intent_id}', repeat('0', 64))`,
      /GOVERNED_RECORD.INTENT_USED/,
    );
    const [published] = await sql<{ intent_id: string }>(
      `SELECT intent_id FROM public.governed_callback_account_publications LIMIT 1`,
    );
    const { id } = await webhook();
    await refused(
      `INSERT INTO public.platform_record_publications (draft_id, drafted_by, published_by, intent_id, request_digest)
       VALUES ('${id}', '${DRAFTER}', '${APPROVER}', '${published.intent_id}', repeat('0', 64))`,
      /GOVERNED_RECORD.INTENT_USED/,
    );
  });
});
