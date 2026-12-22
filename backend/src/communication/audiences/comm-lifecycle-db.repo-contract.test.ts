import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { PrismaService } from '../../prisma/prisma.service';
import { checkQuietHours } from '../cross-cutting/comm-quiet-hours.helper';
import { CommQuietHoursDraftService } from '../quiet-hours-policy/comm-quiet-hours-draft.service';
import { CommQuietHoursReadService } from '../quiet-hours-policy/comm-quiet-hours-read.service';
import { CommQuietHoursSignService } from '../quiet-hours-policy/comm-quiet-hours-sign.service';
import { resolveDispatchAudience } from '../outbox/comm-dispatch-audience.helper';
import type { CommCapabilityGrantSource } from '../outbox/comm-capability-grants';
import type { CommSchoolApprovers } from './comm-approver.port';
import { CommAudienceDraftService } from './comm-audience-draft.service';
import { CommAudiencePublishService } from './comm-audience-publish.service';
import { CommAudienceReadService } from './comm-audience-read.service';

/**
 * features/feature-09 "Audience and quiet-hours policy lifecycles", host half:
 * the whole committed migration chain is replayed into an in-process PostgreSQL
 * and the real services write it through Prisma. Reading supabase/migrations
 * belongs in a *.repo-contract.test.ts (INV-VERIFY-097).
 */
jest.setTimeout(600_000);

const BACKEND = join(__dirname, '../../..');
const REPO = join(BACKEND, '..');
const SERVER = join(
  BACKEND,
  'src/release-authority/testing/release-authority-pglite.server.mjs',
);

let child: ChildProcess;
let prisma: PrismaService;
const saved = { ...process.env };

const tenant = randomUUID();
const school = randomUUID();
const otherSchool = randomUUID();
const drafter = randomUUID();
const approver = randomUUID();
let conversation: string;
let link: string;

const grants: CommCapabilityGrantSource = { isGranted: async () => true };
const approvers: CommSchoolApprovers = {
  isNamedApprover: async (schoolId, _family, personId) =>
    schoolId === school && personId === approver,
};

async function start(): Promise<void> {
  child = spawn(process.execPath, [SERVER], {
    stdio: ['pipe', 'pipe', 'inherit'],
    env: {
      ...process.env,
      RELEASE_AUTHORITY_PGLITE_PROFILE: 'boot-sign-in',
      MIGRATIONS_DIR: join(REPO, 'supabase/migrations'),
      PGLITE_REPLAY_MODULE: join(
        REPO,
        'scripts/lib/pglite-whole-chain-replay.mjs',
      ),
    },
  });
  const port = await new Promise<number>((resolve, reject) => {
    let buffer = '';
    child.once('error', reject);
    child.once('exit', () => reject(new Error('PGlite server exited early')));
    child.stdout?.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      if (!buffer.includes('\n')) return;
      resolve((JSON.parse(buffer.split('\n')[0]) as { port: number }).port);
    });
  });
  process.env.DATABASE_URL = `postgresql://postgres@127.0.0.1:${port}/postgres`;
  process.env.PG_POOL_MAX = '1';
  prisma = new PrismaService();
  await prisma.$connect();
}

async function seed(): Promise<void> {
  await prisma.tenants.create({
    data: {
      id: tenant,
      name: 'Fixture',
      type: 'school',
      slug: tenant,
      country_code: 'KE',
    },
  });
  for (const id of [school, otherSchool]) {
    await prisma.$transaction(async (tx) => {
      await tx.organizations.create({
        data: { id, tenant_id: tenant, name: id, type: 'school' },
      });
      await tx.$executeRaw`INSERT INTO public.schools (tenant_id, organization_id, name, type, level)
        VALUES (${tenant}::uuid, ${id}::uuid, ${id}, 'k12', 'secondary')`;
    });
  }
  for (const id of [drafter, approver]) {
    await prisma.$executeRaw`INSERT INTO auth.users (id, email) VALUES (${id}::uuid, ${`${id}@example.invalid`})`;
    await prisma.$executeRaw`INSERT INTO public.users (id, tenant_id, email, first_name, last_name)
      VALUES (${id}::uuid, ${tenant}::uuid, ${`${id}@example.invalid`}, 'Fixture', 'Person')
      ON CONFLICT (id) DO NOTHING`;
  }
  await prisma.$executeRaw`INSERT INTO public.user_roles (tenant_id, user_id, organization_id, role)
    VALUES (${tenant}::uuid, ${drafter}::uuid, ${school}::uuid, 'principal')`;
  const student = await prisma.students.create({
    data: {
      tenant_id: tenant,
      organization_id: school,
      admission_number: 'A-1',
      first_name: 'Fixture',
      last_name: 'Learner',
    },
  });
  const guardian = await prisma.guardians.create({
    data: {
      tenant_id: tenant,
      first_name: 'Fixture',
      last_name: 'Guardian',
      phone_primary: '+254700000000',
    },
  });
  conversation = (
    await prisma.conversations.create({ data: { tenant_id: tenant } })
  ).id;
  await prisma.conversation_participants.create({
    data: {
      tenant_id: tenant,
      conversation_id: conversation,
      user_id: drafter,
    },
  });
  await prisma.communication_language_activations.create({
    data: {
      tenant_id: tenant,
      language_code: 'en',
      direction: 'ltr',
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      actor_id: drafter,
    },
  });
  link = (
    await prisma.comm_recipient_relationships.create({
      data: {
        tenant_id: tenant,
        learner_ref: student.id,
        person_ref: guardian.id,
        purpose: 'guardian_messaging',
        state: 'established',
        effective_from: new Date('2026-01-01T00:00:00Z'),
        intent_id: randomUUID(),
        request_digest: 'b'.repeat(64),
        actor_id: drafter,
      },
    })
  ).id;
}

beforeAll(async () => {
  await start();
  await prisma.$executeRawUnsafe(
    `CREATE FUNCTION public.fixture_try(s text) RETURNS text LANGUAGE plpgsql AS
     $$ BEGIN EXECUTE s; RETURN 'accepted'; EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$`,
  );
  await seed();
});

afterAll(async () => {
  await prisma?.$disconnect();
  child?.removeAllListeners('exit');
  child?.stdin?.end();
  process.env = saved;
});

const actor = (actorId: string) => ({ tenantId: tenant, actorId });

const draftDto = (over: Record<string, unknown> = {}) => ({
  intent_id: randomUUID(),
  organization_id: school,
  conversation_id: conversation,
  purpose: 'guardian_messaging' as const,
  locale: 'en',
  member_relationship_ids: [link],
  reason: 'Term notices',
  ...over,
});

const publishDto = () => ({
  intent_id: randomUUID(),
  organization_id: school,
  reason: 'Checked',
});

const services = () => ({
  drafts: new CommAudienceDraftService(prisma, grants),
  publisher: new CommAudiencePublishService(prisma, approvers),
  reads: new CommAudienceReadService(prisma, grants, approvers),
});

/**
 * The database's answer to one statement. The in-process wire server drops the
 * connection on a raised error, so the refusal is caught inside the database.
 */
const answer = async (statement: string): Promise<string> => {
  const [row] = await prisma.$queryRawUnsafe<{ r: string }[]>(
    'SELECT public.fixture_try($1) AS r',
    statement,
  );
  return row.r;
};

const literal = (value: string | null) =>
  value === null ? 'NULL' : `'${value}'`;

const inForce = async (audienceId: string) => {
  const definition = await prisma.comm_dispatch_audiences.findFirstOrThrow({
    where: { id: audienceId, tenant_id: tenant },
  });
  return prisma.$transaction((tx) =>
    resolveDispatchAudience(tx, tenant, school, definition, new Date()),
  );
};

describe('AC6 audience persistence on the replayed migration chain', () => {
  it('drafts, publishes and supersedes through the real services', async () => {
    const { drafts, publisher, reads } = services();
    const dto = draftDto();
    const draft = await drafts.draft(actor(drafter), dto);
    await expect(drafts.draft(actor(drafter), dto)).resolves.toMatchObject({
      id: draft.id,
    });
    const publish = publishDto();
    const first = await publisher.publish(actor(approver), draft.id, publish);
    await expect(
      publisher.publish(actor(approver), draft.id, publish),
    ).resolves.toMatchObject({ id: first.id });
    expect(first).toMatchObject({ version: 1, in_force: true });
    await expect(inForce(first.id)).resolves.toMatchObject({ estimated: 1 });

    const next = await drafts.draft(
      actor(drafter),
      draftDto({ supersedes_audience_id: first.id }),
    );
    const second = await publisher.publish(
      actor(approver),
      next.id,
      publishDto(),
    );
    expect(second).toMatchObject({
      version: 2,
      series_id: first.series_id,
    });
    await expect(inForce(first.id)).rejects.toThrow(
      'This operation is not permitted.',
    );
    await expect(inForce(second.id)).resolves.toMatchObject({ estimated: 1 });
    const listed = await reads.listPublished(actor(approver), {
      organization_id: school,
    });
    expect(listed.items.map((a) => [a.version, a.in_force])).toEqual([
      [2, true],
      [1, false],
    ]);
    await expect(
      reads.listDrafts(actor(approver), { organization_id: otherSchool }),
    ).resolves.toMatchObject({ total: 0 });
    await expect(
      prisma.audit_logs.count({
        where: { tenant_id: tenant, resource_type: 'comm_audience' },
      }),
    ).resolves.toBe(2);
  });

  it('refuses every edit or delete of a draft or a published audience', async () => {
    for (const table of [
      'comm_audience_drafts',
      'comm_audience_draft_members',
      'comm_dispatch_audiences',
      'comm_dispatch_audience_members',
    ]) {
      await expect(
        answer(`UPDATE public.${table} SET tenant_id = tenant_id`),
      ).resolves.toContain('immutable');
      await expect(answer(`DELETE FROM public.${table}`)).resolves.toContain(
        'immutable',
      );
    }
  });

  it('refuses a self-published, draftless, altered or padded audience in the database', async () => {
    const { drafts } = services();
    const draft = await drafts.draft(actor(drafter), draftDto());
    const insert = (over: {
      by?: string;
      draftId?: string | null;
      purpose?: string;
    }) =>
      answer(`INSERT INTO public.comm_dispatch_audiences
        (tenant_id, organization_id, sender_principal_id, conversation_id, purpose,
         locale, draft_id, series_id, version, published_by, publish_reason, publish_intent_id)
        VALUES ('${tenant}', '${school}', '${drafter}', '${conversation}',
         '${over.purpose ?? 'guardian_messaging'}', 'en',
         ${literal(over.draftId === undefined ? draft.id : over.draftId)},
         '${draft.series_id}', ${draft.version}, '${over.by ?? approver}', 'x', '${randomUUID()}')`);
    await expect(insert({ by: drafter })).resolves.toContain(
      'COMM_SELF_APPROVAL_REFUSED',
    );
    await expect(insert({ draftId: null })).resolves.toContain(
      'COMM_AUDIENCE_PUBLICATION_WITHOUT_DRAFT',
    );
    await expect(insert({ purpose: 'payer_notices' })).resolves.toContain(
      'DIFFERS_FROM_DRAFT',
    );
    const published = await prisma.comm_dispatch_audiences.findFirstOrThrow({
      where: { tenant_id: tenant, version: 2 },
    });
    await expect(
      answer(`INSERT INTO public.comm_dispatch_audience_members VALUES
        ('${tenant}', '${school}', '${published.id}', '${randomUUID()}')`),
    ).resolves.toContain('COMM_AUDIENCE_MEMBER_NOT_IN_DRAFT');
    await expect(
      answer(`INSERT INTO public.comm_audience_draft_members VALUES
        ('${tenant}', '${school}', '${published.draft_id}', '${randomUUID()}')`),
    ).resolves.toContain('COMM_AUDIENCE_ALREADY_PUBLISHED');
    await expect(insert({})).resolves.toBe('accepted');
  });

  it('signs quiet hours through the real services and the worker applies only that', async () => {
    const drafts = new CommQuietHoursDraftService(prisma, grants);
    const signer = new CommQuietHoursSignService(prisma, approvers);
    const reads = new CommQuietHoursReadService(prisma, grants, approvers);
    const row = { tenant_id: tenant, organization_id: school };
    const worker = () => checkQuietHours(prisma, row, 'sms', new Date());
    const values = {
      organization_id: school,
      channel: 'sms' as const,
      window_kind: 'none' as const,
      timezone: 'Africa/Nairobi',
      effective_from: '2026-01-01T00:00:00.000Z',
      reason: 'No quiet window',
    };
    const notSigned = {
      kind: 'suppress',
      reason: 'QUIET_HOURS_POLICY_NOT_SIGNED',
    };
    const dto = { ...values, intent_id: randomUUID() };
    const draft = await drafts.draft(actor(drafter), dto);
    await expect(drafts.draft(actor(drafter), dto)).resolves.toMatchObject({
      id: draft.id,
    });
    await expect(worker()).resolves.toEqual(notSigned);
    const sign = publishDto();
    const signed = await signer.sign(actor(approver), draft.id, sign);
    await expect(
      signer.sign(actor(approver), draft.id, sign),
    ).resolves.toMatchObject({ id: signed.id });
    expect(signed).toMatchObject({ version: 1, in_force: true });
    await expect(worker()).resolves.toEqual({ kind: 'dispatch' });

    const later = await drafts.draft(actor(drafter), {
      ...values,
      intent_id: randomUUID(),
      effective_from: '2999-01-01T00:00:00.000Z',
    });
    await signer.sign(actor(approver), later.id, publishDto());
    const listed = await reads.listSigned(actor(approver), {
      organization_id: school,
    });
    expect(listed.items.map((p) => [p.version, p.in_force])).toEqual([
      [2, false],
      [1, true],
    ]);
    await expect(
      reads.listDrafts(actor(drafter), { organization_id: school }),
    ).resolves.toMatchObject({ total: 2 });
  });

  it('refuses every edit of a policy and a self, draftless, altered or stale signature', async () => {
    for (const table of [
      'comm_quiet_hours_policy_drafts',
      'comm_quiet_hours_policies',
    ]) {
      await expect(
        answer(`UPDATE public.${table} SET tenant_id = tenant_id`),
      ).resolves.toContain('COMM_QUIET_HOURS_APPEND_ONLY');
      await expect(answer(`DELETE FROM public.${table}`)).resolves.toContain(
        'COMM_QUIET_HOURS_APPEND_ONLY',
      );
    }
    const draft = await new CommQuietHoursDraftService(prisma, grants).draft(
      actor(drafter),
      {
        intent_id: randomUUID(),
        organization_id: school,
        channel: 'email',
        window_kind: 'daily',
        start_minute: 1200,
        end_minute: 360,
        timezone: 'Africa/Nairobi',
        effective_from: '2026-01-01T00:00:00.000Z',
        reason: 'Evening',
      },
    );
    const insert = (over: {
      by?: string;
      draftId?: string | null;
      end?: number;
      version?: number;
    }) =>
      answer(`INSERT INTO public.comm_quiet_hours_policies
        (tenant_id, organization_id, channel, version, window_kind, start_minute,
         end_minute, timezone, signed_off_by, signed_off_at, effective_from,
         draft_id, sign_reason, sign_intent_id)
        VALUES ('${tenant}', '${school}', 'email', ${over.version ?? 1}, 'daily', 1200,
         ${over.end ?? 360}, 'Africa/Nairobi', '${over.by ?? approver}', now(),
         '2026-01-01T00:00:00Z',
         ${literal(over.draftId === undefined ? draft.id : over.draftId)}, 'x', '${randomUUID()}')`);
    await expect(insert({ by: drafter })).resolves.toContain(
      'COMM_SELF_APPROVAL_REFUSED',
    );
    await expect(insert({ draftId: null })).resolves.toContain(
      'COMM_QUIET_HOURS_SIGNATURE_WITHOUT_DRAFT',
    );
    await expect(insert({ end: 400 })).resolves.toContain('DIFFERS_FROM_DRAFT');
    await expect(insert({})).resolves.toBe('accepted');
    await expect(insert({})).resolves.toContain('COMM_QUIET_HOURS_STALE');

    const rows = await prisma.$queryRawUnsafe<
      { rls: boolean; granted: boolean }[]
    >(`SELECT relrowsecurity AS rls,
         has_table_privilege('authenticated', oid, 'SELECT')
         OR has_table_privilege('authenticated', oid, 'INSERT')
         OR has_table_privilege('anon', oid, 'SELECT')
         OR has_table_privilege('anon', oid, 'INSERT') AS granted
       FROM pg_class
       WHERE relname IN ('comm_quiet_hours_policy_drafts', 'comm_quiet_hours_policies')`);
    expect(rows).toEqual([
      { rls: true, granted: false },
      { rls: true, granted: false },
    ]);
  });

  it('enables row security and grants client roles nothing', async () => {
    const rows = await prisma.$queryRawUnsafe<
      { relname: string; rls: boolean; granted: boolean }[]
    >(`SELECT relname, relrowsecurity AS rls,
         has_table_privilege('authenticated', oid, 'SELECT')
         OR has_table_privilege('authenticated', oid, 'INSERT')
         OR has_table_privilege('anon', oid, 'SELECT')
         OR has_table_privilege('anon', oid, 'INSERT') AS granted
       FROM pg_class
       WHERE relname IN ('comm_audience_drafts', 'comm_audience_draft_members',
         'comm_dispatch_audiences', 'comm_dispatch_audience_members')
       ORDER BY relname`);
    expect(rows).toHaveLength(4);
    for (const row of rows) {
      expect(row).toMatchObject({ rls: true, granted: false });
    }
  });
});
