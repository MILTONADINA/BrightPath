/**
 * Feature 83 FR-013 (database half): the shipped GdprErasureService refuses a
 * held person through the real Prisma client, against an in-process PostgreSQL
 * holding every committed migration. It reads supabase/ outside backend/, so it
 * is a *.repo-contract.test.ts and runs on the host (gate [84],
 * jest.repo-contract.config.js).
 */
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { HttpException, Logger } from '@nestjs/common';
import { writeRoleGrant } from '../auth/role-grants/role-grant-issue.helper';
import { rightsCaseDedupeKey } from '../privacy-rights/rights-case-policy.helper';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { GdprErasureService } from './gdpr-erasure.service';
import { assertErasedSubjectReceiptAuthority } from './gdpr-erased-subject-authority.helper';

jest.setTimeout(240_000);
const saved = { ...process.env };
const root = resolve(__dirname, '../../..');

let db: ReleaseAuthorityDb;
let service: GdprErasureService;

beforeAll(async () => {
  process.env.MIGRATIONS_DIR = resolve(root, 'supabase/migrations');
  process.env.PGLITE_REPLAY_MODULE = resolve(
    root,
    'scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  // Platform-managed table the replay chain does not create; the same stand-in
  // as gdpr-erasure-case-replay.repo-contract.test.ts.
  await db.prisma.$executeRaw`
    CREATE TABLE IF NOT EXISTS auth.sessions
      (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid)`;
  service = new GdprErasureService(db.prisma);
});
afterAll(async () => {
  await db.stop();
  process.env = { ...saved };
});

async function school(tenant: string): Promise<string> {
  const id = randomUUID();
  await db.prisma.$transaction(async (tx) => {
    await tx.organizations.create({
      data: { id, tenant_id: tenant, name: `School ${id}`, type: 'school' },
      select: { id: true },
    });
    await tx.schools.create({
      data: { tenant_id: tenant, organization_id: id, name: `School ${id}` },
      select: { id: true },
    });
  });
  return id;
}

async function tenantWithSchool() {
  const tenant = randomUUID();
  await db.prisma.tenants.create({
    data: {
      id: tenant,
      name: 'Synthetic',
      type: 'school',
      slug: `t-${tenant}`,
      country_code: 'KE',
    },
    select: { id: true },
  });
  return { tenant, organization: await school(tenant) };
}

/** A learner of one school with a login and an approved erasure case. */
async function approvedLearner() {
  const at = await tenantWithSchool();
  const subject = randomUUID();
  const admin = randomUUID();
  const learner = randomUUID();
  const caseId = randomUUID();
  for (const id of [subject, admin]) {
    await db.prisma.$executeRaw`
      INSERT INTO auth.users (id, email)
      VALUES (${id}::uuid, ${`${id}@example.test`})`;
    await db.prisma.$executeRaw`
      INSERT INTO public.profiles (id, email, full_name)
      VALUES (${id}::uuid, ${`${id}@example.test`}, 'Synthetic')
      ON CONFLICT (id) DO NOTHING`;
  }
  await db.prisma.user_roles.create({
    data: {
      user_id: subject,
      tenant_id: at.tenant,
      organization_id: at.organization,
      role: 'student',
    },
    select: { id: true },
  });
  await db.prisma.students.create({
    data: {
      id: learner,
      tenant_id: at.tenant,
      organization_id: at.organization,
      profile_id: subject,
      admission_number: `A-${learner}`,
      first_name: 'Synthetic',
      last_name: 'Learner',
      date_of_birth: new Date('2012-01-01T00:00:00Z'),
      gender: 'female',
    },
    select: { id: true },
  });
  await db.prisma.rights_cases.create({
    data: {
      id: caseId,
      tenant_id: at.tenant,
      organization_id: at.organization,
      case_type: 'ERASURE',
      status: 'FULFILLING',
      decision: 'GRANTED',
      requester_authority: 'SUBJECT',
      intake_channel: 'SCHOOL_OFFICE',
      dedupe_key: rightsCaseDedupeKey(at.tenant, subject, 'ERASURE'),
      subject_digest: 'a'.repeat(64),
      subject_ref: subject,
      intent_id: randomUUID(),
      recorded_by: admin,
    },
    select: { id: true },
  });
  return { ...at, subject, admin, learner, caseId };
}

type Learner = Awaited<ReturnType<typeof approvedLearner>>;

async function place(
  at: { tenant: string; organization: string },
  subjectRef: string,
): Promise<string> {
  const row = await db.prisma.privacy_legal_holds.create({
    data: {
      tenant_id: at.tenant,
      organization_id: at.organization,
      subject_ref: subjectRef,
      ground: 'synthetic ground',
      authority: 'synthetic authority',
      created_by: randomUUID(),
    },
    select: { id: true },
  });
  return row.id;
}

const release = (id: string) =>
  db.prisma.privacy_legal_holds.update({
    where: { id },
    data: { released_at: new Date() },
    select: { id: true },
  });

const actor = (who: Learner) => ({
  actorUserId: who.admin,
  organizationScope: { tenantWide: true, organizationIds: [] },
});

const erase = (who: Learner) =>
  service.requestDataErasure(
    who.subject,
    'school decision',
    who.tenant,
    actor(who),
    who.caseId,
  );

const outcome = (who: Learner) =>
  erase(who).then(
    () => 'ERASURE ADMITTED',
    (error: unknown) =>
      error instanceof HttpException
        ? { status: error.getStatus(), body: error.getResponse() }
        : error,
  );

const heldRefusal = {
  status: 409,
  body: expect.objectContaining({ code: 'RIGHTS.ERASURE.LEGAL_HOLD' }),
};

const storedLearner = (who: Learner) =>
  db.prisma.students.findUnique({
    where: { id: who.learner },
    select: { first_name: true, profile_id: true },
  });

const storedCompletions = (who: Learner) =>
  db.prisma.security_audit_events.count({
    where: { tenant_id: who.tenant, event_type: 'data_erasure_completed' },
  });

async function untouched(who: Learner) {
  await expect(storedLearner(who)).resolves.toEqual({
    first_name: 'Synthetic',
    profile_id: who.subject,
  });
  await expect(storedCompletions(who)).resolves.toBe(0);
}

/**
 * PGlite's socket server can leave stray protocol messages behind a failed
 * statement, so the next reply or two on that connection belong to nothing: a
 * read answers null or rejects. Read until both reads answer twice running,
 * then assert. A stored row is never absent (the erasure rewrites learner rows,
 * it does not delete them), so this cannot hide an erasure.
 */
async function settle(who: Learner) {
  let answered = 0;
  for (let attempt = 0; attempt < 12 && answered < 2; attempt += 1) {
    try {
      const row = await storedLearner(who);
      await storedCompletions(who);
      answered = row ? answered + 1 : 0;
    } catch {
      answered = 0;
    }
  }
  expect(answered).toBe(2);
}

it('AC1/AC2 (database): a held learner is refused and nothing changes; once released the erasure runs', async () => {
  const who = await approvedLearner();
  const id = await place(who, who.learner);

  await expect(outcome(who)).resolves.toEqual(heldRefusal);
  await untouched(who);

  await release(id);
  await expect(erase(who)).resolves.toMatchObject({ success: true });
});

it('AC1 (database): a hold at a second school where the person has a role refuses', async () => {
  const who = await approvedLearner();
  const second = await school(who.tenant);
  await db.prisma.user_roles.create({
    data: {
      user_id: who.subject,
      tenant_id: who.tenant,
      organization_id: second,
      role: 'parent',
    },
    select: { id: true },
  });
  await place({ tenant: who.tenant, organization: second }, who.subject);

  await expect(outcome(who)).resolves.toEqual(heldRefusal);
  await untouched(who);
});

it('AC3 (database): holds of another tenant and of an unrelated school naming the same ids do not refuse', async () => {
  const who = await approvedLearner();
  const elsewhere = await tenantWithSchool();
  const sibling = await school(who.tenant);
  const own = await place(who, who.subject);
  await expect(outcome(who)).resolves.toEqual(heldRefusal);
  await release(own);

  await place(elsewhere, who.subject);
  await place({ tenant: who.tenant, organization: sibling }, who.learner);

  await expect(erase(who)).resolves.toMatchObject({ success: true });
});

/** A canonical role grant, written by the production writer: no user_roles row. */
async function grantRole(
  who: Learner,
  organization: string,
  effectiveFrom = new Date(),
  principal = who.subject,
) {
  // The writer's audit row names the grantor in public.users.
  await db.prisma.$executeRaw`
    INSERT INTO public.users (id, email, first_name, last_name)
    VALUES (${who.admin}::uuid, ${`${who.admin}@example.test`}, 'Syn', 'Admin')
    ON CONFLICT (id) DO NOTHING`;
  return db.prisma.$transaction((tx) =>
    writeRoleGrant(tx, {
      tenantId: who.tenant,
      organizationId: organization,
      principalId: principal,
      role: 'teacher',
      grantedBy: who.admin,
      effectiveFrom,
      effectiveTo: null,
      intentId: randomUUID(),
      digest: 'b'.repeat(64),
      now: new Date(),
      auditAction: 'access.role_grant.issued',
    }),
  );
}

/** A canonical grant of tenant scope: it names no school. */
const grantTenantWide = (
  tenant: string,
  who: Learner,
  status: 'ACTIVE' | 'REVOKED' = 'ACTIVE',
) =>
  db.prisma.access_grants.create({
    data: {
      tenant_id: tenant,
      scope_kind: 'TENANT',
      organization_id: null,
      principal_id: who.subject,
      operations: ['synthetic.read'],
      effective_from: new Date(),
      status,
      granted_by: who.admin,
      intent_id: randomUUID(),
      request_digest: 'c'.repeat(64),
      grant_key: randomUUID(),
    },
    select: { id: true },
  });

/** A second school of the learner's tenant, with a hold on the user id. */
async function heldSecondSchool(who: Learner) {
  const second = await school(who.tenant);
  await place({ tenant: who.tenant, organization: second }, who.subject);
  return second;
}

it('FR-013 (database): a hold at a school reached only by a canonical grant refuses', async () => {
  const who = await approvedLearner();
  await grantRole(who, await heldSecondSchool(who));

  await expect(outcome(who)).resolves.toEqual(heldRefusal);
  await untouched(who);
});

it('FR-013 (database): a scheduled canonical grant counts, because the erasure ends it', async () => {
  const who = await approvedLearner();
  const nextYear = new Date(Date.now() + 365 * 86_400_000);
  await grantRole(who, await heldSecondSchool(who), nextYear);

  await expect(outcome(who)).resolves.toEqual(heldRefusal);
  await untouched(who);
});

it('FR-013 (database): a tenant-scope grant is held by a hold at any school', async () => {
  const who = await approvedLearner();
  await heldSecondSchool(who);
  await grantTenantWide(who.tenant, who);

  await expect(outcome(who)).resolves.toEqual(heldRefusal);
  await untouched(who);
});

it('FR-013 (database): a revoked grant, an ended status, another tenant or another person adds no school', async () => {
  const who = await approvedLearner();
  const second = await heldSecondSchool(who);
  const revoked = await grantRole(who, second);
  await db.prisma.access_grant_revocations.create({
    data: {
      tenant_id: who.tenant,
      organization_id: second,
      grant_id: revoked.id,
      revoked_by: who.admin,
      revoked_at: new Date(),
      intent_id: randomUUID(),
      request_digest: 'd'.repeat(64),
      reason: 'synthetic',
    },
    select: { id: true },
  });
  await grantTenantWide(who.tenant, who, 'REVOKED');
  await grantTenantWide((await tenantWithSchool()).tenant, who);
  const colleague = await approvedLearner();
  await grantRole(who, second, new Date(), colleague.subject);

  await expect(erase(who)).resolves.toMatchObject({ success: true });
});

/** An administrator of the learner's own school only. */
const eraseAsSchoolAdmin = (who: Learner) =>
  service.requestDataErasure(
    who.subject,
    'school decision',
    who.tenant,
    {
      actorUserId: who.admin,
      organizationScope: {
        tenantWide: false,
        organizationIds: [who.organization],
      },
    },
    who.caseId,
  );

it('ADR-006 (database): a canonical grant at another school puts the person out of a school administrator reach', async () => {
  await expect(
    eraseAsSchoolAdmin(await approvedLearner()),
  ).resolves.toMatchObject({ success: true });

  const who = await approvedLearner();
  await grantRole(who, await school(who.tenant));

  await expect(eraseAsSchoolAdmin(who)).rejects.toMatchObject({ status: 404 });
  await untouched(who);
});

/**
 * No second session fits this fixture, so the race is proven by the lock: a
 * trigger on the completion write, the erasure's last statement, records which
 * locks that transaction holds on the register. SHARE conflicts with the ROW
 * EXCLUSIVE lock every insert takes, so no hold can commit before it ends.
 */
it('FR-013 (database): the erasure still holds a SHARE lock on the register when it records completion', async () => {
  const who = await approvedLearner();
  await db.prisma.$executeRaw`CREATE TABLE public.zz_held_locks (mode text)`;
  await db.prisma.$executeRaw`
    CREATE FUNCTION public.zz_record_locks() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      INSERT INTO public.zz_held_locks SELECT l.mode FROM pg_locks l
        WHERE l.relation = 'public.privacy_legal_holds'::regclass
          AND l.pid = pg_backend_pid() AND l.granted;
      RETURN NEW;
    END $$`;
  await db.prisma.$executeRaw`
    CREATE TRIGGER zz_record_locks BEFORE INSERT ON public.security_audit_events
    FOR EACH ROW EXECUTE FUNCTION public.zz_record_locks()`;
  try {
    await expect(erase(who)).resolves.toMatchObject({ success: true });
    const held = await db.prisma.$queryRaw<Array<{ mode: string }>>`
      SELECT mode FROM public.zz_held_locks`;
    expect(held.map((row) => row.mode)).toContain('ShareLock');
  } finally {
    await db.prisma.$executeRaw`
      DROP TRIGGER zz_record_locks ON public.security_audit_events`;
    await db.prisma.$executeRaw`DROP FUNCTION public.zz_record_locks()`;
    await db.prisma.$executeRaw`DROP TABLE public.zz_held_locks`;
  }
  // The backend role may take that lock: it needs more than SELECT. This is
  // the harness's copy of the platform grants, not a deployed database.
  await expect(
    db.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL ROLE service_role`;
      await tx.$executeRaw`LOCK TABLE public.privacy_legal_holds IN SHARE MODE`;
    }),
  ).resolves.toBeUndefined();
});

it('AC4 (database): a register the database will not read refuses and nothing changes', async () => {
  const warn = jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);
  const who = await approvedLearner();
  await db.prisma.$executeRaw`
    ALTER TABLE public.privacy_legal_holds RENAME TO privacy_legal_holds_gone`;
  try {
    await expect(outcome(who)).resolves.toEqual({
      status: 503,
      body: expect.objectContaining({
        code: 'RIGHTS.ERASURE.LEGAL_HOLD_UNREADABLE',
      }),
    });
    await settle(who);
    await untouched(who);
  } finally {
    await db.prisma.$executeRaw`
      ALTER TABLE public.privacy_legal_holds_gone RENAME TO privacy_legal_holds`;
    warn.mockRestore();
  }
});

it('FR-015 (database): the erased subject keeps the restriction receipt under a later hold, and the case still replays', async () => {
  const who = await approvedLearner();
  const id = await place(who, who.subject);
  await expect(outcome(who)).resolves.toEqual(heldRefusal);
  await release(id);
  const first = await erase(who);

  await place(who, who.subject);

  await expect(
    assertErasedSubjectReceiptAuthority(
      db.prisma,
      who.subject,
      who.tenant,
      actor(who),
    ),
  ).resolves.toBeUndefined();
  await expect(erase(who)).resolves.toEqual(first);
});
