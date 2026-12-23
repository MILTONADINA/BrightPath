/**
 * PPS-1..PPS-6 (BP-ASSESSMENT-POLICY-001) on a real PostgreSQL (PGlite) holding
 * the whole migration chain, through the real service and PrismaService.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { PrismaService } from '../../prisma/prisma.service';
import { AcademicPublicationPolicyService } from '../academic-publication-policy.service';

interface Seed {
  port: number;
  tenantId: string;
  schoolId: string;
  otherSchoolId: string;
  principals: string[];
  before: unknown[];
  after: unknown[];
}

const values = {
  moderation_required: false,
  appeal_enabled: false,
  appeal_window_days: null,
  appeal_evidence_minimum: null,
  bulk_attendance_enabled: false,
  bulk_grade_draft_enabled: false,
};

jest.setTimeout(240_000);

let child: ChildProcess;
let seed: Seed;
let prisma: PrismaService;
let service: AcademicPublicationPolicyService;

beforeAll(async () => {
  const server = spawn(
    process.execPath,
    [join(__dirname, 'policy-signer-pglite.server.mjs')],
    { stdio: ['pipe', 'pipe', 'inherit'] },
  );
  child = server;
  seed = await new Promise<Seed>((resolve, reject) => {
    let buffer = '';
    server.once('error', reject);
    server.once('exit', () => reject(new Error('PGlite server exited early')));
    server.stdout.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      if (buffer.includes('\n'))
        resolve(JSON.parse(buffer.split('\n')[0]) as Seed);
    });
  });
  process.env.DATABASE_URL = `postgresql://postgres@127.0.0.1:${seed.port}/postgres`;
  process.env.PG_POOL_MAX = '1';
  prisma = new PrismaService();
  await prisma.$connect();
  service = new AcademicPublicationPolicyService(prisma);
}, 240_000);

afterAll(async () => {
  await prisma?.$disconnect();
  child?.removeAllListeners('exit');
  child?.stdin?.end();
  await new Promise<void>((resolve) => {
    if (!child || child.exitCode !== null) resolve();
    else child.once('exit', () => resolve());
  });
});

const actor = (organizationId = seed.schoolId) => ({
  actorId: seed.principals.pop()!,
  tenantId: seed.tenantId,
  organizationId,
});
const versions = (organizationId: string) =>
  prisma.academic_publication_policies.findMany({
    where: { tenant_id: seed.tenantId, organization_id: organizationId },
    orderBy: { version: 'asc' },
  });

it('PPS-6 the migration leaves existing rows and the policy in force untouched', async () => {
  expect(seed.after).toEqual(seed.before);
  expect(seed.after).toHaveLength(2);
  await expect(service.current(actor())).resolves.toMatchObject({
    policy: { version: 1, drafted_by: null },
  });
});

it('PPS-3 an unsigned draft from before the migration cannot be signed', async () => {
  const holder = actor();
  const { draft } = await service.pendingDraft(holder);
  expect(draft).toMatchObject({ version: 2, drafted_by: null });
  await expect(
    service.sign(holder, draft!.id, randomUUID()),
  ).rejects.toMatchObject({
    response: { code: 'ACADEMIC.POLICY.DRAFTER_UNRECORDED' },
  });
  await expect(versions(seed.schoolId)).resolves.toMatchObject([
    { version: 1, superseded_at: null },
    { version: 2, signed_at: null },
  ]);
});

it('PPS-5 draft and sign with the same key are applied once in the database', async () => {
  const drafter = actor(seed.otherSchoolId);
  const signer = actor(seed.otherSchoolId);
  const draftKey = randomUUID();
  const first = await service.draft(drafter, values, draftKey);
  await expect(service.draft(drafter, values, draftKey)).resolves.toMatchObject(
    { id: first.id, drafted_by: drafter.actorId },
  );
  await expect(
    service.draft(
      drafter,
      { ...values, bulk_attendance_enabled: true },
      draftKey,
    ),
  ).rejects.toMatchObject({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  });

  await expect(
    service.sign(drafter, first.id, randomUUID()),
  ).rejects.toMatchObject({
    response: { code: 'ACADEMIC.POLICY.SELF_SIGN_FORBIDDEN' },
  });
  const signKey = randomUUID();
  await service.sign(signer, first.id, signKey);
  await expect(service.sign(signer, first.id, signKey)).resolves.toMatchObject({
    id: first.id,
    signed_by: signer.actorId,
  });
  await expect(
    service.sign(signer, randomUUID(), signKey),
  ).rejects.toMatchObject({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  });

  await expect(versions(seed.otherSchoolId)).resolves.toHaveLength(1);
  await expect(
    prisma.academic_publication_intents.findMany({
      where: { organization_id: seed.otherSchoolId },
      orderBy: { operation_id: 'asc' },
    }),
  ).resolves.toMatchObject([
    { operation_id: 'academic.policy.draft', result_ref: first.id },
    { operation_id: 'academic.policy.sign', result_ref: first.id },
  ]);
  await expect(
    prisma.audit_logs.count({ where: { school_id: seed.otherSchoolId } }),
  ).resolves.toBe(2);
});

it('PPS-6 row security stays on and client roles hold no privilege', async () => {
  await expect(
    prisma.$queryRaw`
      SELECT c.relrowsecurity AS rls,
             bool_or(has_table_privilege(r.role, c.oid, p.privilege)) AS granted,
             bool_or(has_column_privilege(r.role, c.oid, 'drafted_by', 'SELECT'))
               AS drafter_readable
        FROM pg_class c
        CROSS JOIN (VALUES ('anon'), ('authenticated')) AS r(role)
        CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) AS p(privilege)
       WHERE c.oid = 'public.academic_publication_policies'::regclass
       GROUP BY c.relrowsecurity`,
  ).resolves.toEqual([{ rls: true, granted: false, drafter_readable: false }]);
});

// Keep this refusal LAST: the PGlite socket server drops the connection after
// the CHECK violation, so any later query fails with "Connection terminated".
it('PPS-2 the database refuses a row signed by its own drafter', async () => {
  const drafter = actor();
  const row = await service.draft(drafter, values, randomUUID());
  await expect(
    prisma.academic_publication_policies.update({
      where: { id: row.id },
      data: { signed_by: drafter.actorId, signed_at: new Date() },
    }),
  ).rejects.toThrow('academic_publication_policies_two_person');
});
