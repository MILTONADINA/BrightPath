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
