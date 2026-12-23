import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { Test, type TestingModule } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { EnrolmentCreateService } from '../enrolment-create/enrolment-create.service';
import { EnrolmentPolicyService } from '../enrolment-create/enrolment-policy.service';
import { EnrolmentPrerequisiteService } from '../enrolment-create/enrolment-prerequisite.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { EnrolmentPrerequisiteKindReadsService } from './enrolment-prerequisite-kind-reads.service';
import { EnrolmentPrerequisiteRecordReadsService } from './enrolment-prerequisite-record-reads.service';
import { seedTestCursorRoot } from './enrolment-prerequisite-reads.spec-helper';

/**
 * FR-021 against a real PostgreSQL (PGlite) holding the WHOLE committed
 * migration chain, through the real Prisma client: the reads' SQL (tenant,
 * school, learner, unconsumed and kind predicates, uuid keyset) and the real
 * create operation, with its database triggers, on every record listed.
 * The (tenant, school, learner) foreign key already keeps a record of another
 * tenant or school from naming this learner, so the tenant and school
 * predicates are proven by rows written with that check switched off.
 * Reads supabase/migrations, so it is a repo-contract test (gate [84]).
 * One connection: interleaving only, not multi-connection locking. The audit
 * writer is a stub.
 */
jest.setTimeout(600_000);

const KINDS = ['ACCEPTED_OFFER', 'APPLICATION_SCORE', 'EXISTING_ROSTER'];

interface School {
  tenantId: string;
  organizationId: string;
  actorId: string;
  calendarId: string;
}

let db: ReleaseAuthorityDb;
let services: TestingModule;
let home: School;
let abroad: School;

async function school(tag: string): Promise<School> {
  const prisma = db.prisma;
  const tenantId = randomUUID();
  const organizationId = randomUUID();
  const actorId = randomUUID();
  await prisma.tenants.create({
    data: {
      id: tenantId,
      name: tag,
      type: 'school',
      slug: `reads-${tag}`,
      country_code: 'KE',
      timezone: 'Africa/Nairobi',
    },
  });
  // The school and its one profile commit together (deferred constraint).
  await prisma.$transaction([
    prisma.organizations.create({
      data: {
        id: organizationId,
        tenant_id: tenantId,
        name: tag,
        type: 'school',
      },
    }),
    prisma.schools.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        name: tag,
      },
    }),
  ]);
  await prisma.access_grants.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      scope_kind: 'SCHOOL',
      principal_id: actorId,
      role: 'school_administrator',
      operations: ['BP-ENROLMENT-CREATE-001'],
      effective_from: new Date('2020-01-01T00:00:00.000Z'),
      status: 'ACTIVE',
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: randomUUID(),
    },
  });
  const year = await prisma.academic_years.create({
    data: {
      tenant_id: tenantId,
      name: 'Year',
      start_date: new Date('2020-01-01'),
      end_date: new Date('2099-12-31'),
      status: 'active',
    },
  });
  // A calendar is drafted, given a term and published by the database function.
  const calendar = await prisma.academic_calendar_versions.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      academic_year_id: year.id,
      version_no: 1,
      status: 'draft',
      created_by: actorId,
    },
  });
  await prisma.$executeRaw`INSERT INTO public.academic_calendar_terms
    (tenant_id, organization_id, version_id, term_no, label, starts_on, ends_on)
    VALUES (${tenantId}::uuid, ${organizationId}::uuid, ${calendar.id}::uuid,
      1, 'Term 1', DATE '2020-01-01', DATE '2099-12-31')`;
  await prisma.$executeRaw`SELECT public.academic_calendar_publish(
    ${tenantId}::uuid, ${organizationId}::uuid, ${calendar.id}::uuid, ${actorId}::uuid)::text`;
  return { tenantId, organizationId, actorId, calendarId: calendar.id };
}

async function learner(at: School): Promise<string> {
  const row = await db.prisma.students.create({
    data: {
      tenant_id: at.tenantId,
      organization_id: at.organizationId,
      admission_number: randomUUID().slice(0, 12),
      first_name: 'Test',
      last_name: 'Learner',
      current_status: 'active',
    },
  });
  return row.id;
}

async function cohort(at: School): Promise<string> {
  const row = await db.prisma.academic_cohort_versions.create({
    data: {
      tenant_id: at.tenantId,
      organization_id: at.organizationId,
      cohort_key: randomUUID(),
      version_no: 1,
      calendar_version_id: at.calendarId,
      name: 'Cohort',
      level_code: 'L1',
      capacity: 30,
      status: 'published',
      published_by: at.actorId,
    },
  });
  return row.id;
}

async function publishPolicy(at: School, kinds: string[]): Promise<string> {
  const service = services.get(EnrolmentPolicyService);
  const draft = await service.draft(at.tenantId, at.actorId, {
    organization_id: at.organizationId,
    prerequisite_kinds: kinds,
    intent_id: randomUUID(),
  });
  await service.publish(at.tenantId, at.actorId, draft.id, {
    organization_id: at.organizationId,
    intent_id: randomUUID(),
  });
  return draft.id;
}

async function authorize(at: School, learnerId: string, kind: string) {
  const record = await services
    .get(EnrolmentPrerequisiteService)
    .authorize(at.tenantId, at.actorId, {
      organization_id: at.organizationId,
      learner_id: learnerId,
      prerequisite_kind: kind,
      intent_id: randomUUID(),
    });
  return record.id;
}

async function enrol(at: School, learnerId: string, recordId: string) {
  const cohortVersionId = await cohort(at);
  return services.get(EnrolmentCreateService).create(at.tenantId, at.actorId, {
    organization_id: at.organizationId,
    learner_id: learnerId,
    cohort_version_id: cohortVersionId,
    effective_from: '2026-01-02',
    prerequisite_record_id: recordId,
    intent_id: randomUUID(),
  });
}

function list(
  at: School,
  learnerId: string,
  page: { limit?: number; cursor?: string } = {},
) {
  return services
    .get(EnrolmentPrerequisiteRecordReadsService)
    .list(at.tenantId, at.actorId, {
      organization_id: at.organizationId,
      learner_id: learnerId,
      ...page,
    });
}

const savedEnv = { ...process.env };

beforeAll(async () => {
  seedTestCursorRoot();
  process.env.MIGRATIONS_DIR = resolve(
    __dirname,
    '../../../supabase/migrations',
  );
  process.env.PGLITE_REPLAY_MODULE = resolve(
    __dirname,
    '../../../scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  services = await Test.createTestingModule({
    providers: [
      EnrolmentCreateService,
      EnrolmentPolicyService,
      EnrolmentPrerequisiteService,
      EnrolmentPrerequisiteRecordReadsService,
      EnrolmentPrerequisiteKindReadsService,
      { provide: PrismaService, useValue: db.prisma },
      { provide: AuditService, useValue: { logAwait: () => undefined } },
    ],
  }).compile();
  home = await school('home');
  abroad = await school('abroad');
});

afterAll(async () => {
  await services?.close();
  await db?.stop();
  process.env = savedEnv;
});

describe('FR-021 prerequisite reads on the committed migration chain', () => {
  it('lists exactly what the create operation accepts, page by page', async () => {
    const policyId = await publishPolicy(home, KINDS);
    await publishPolicy(abroad, KINDS);
    const child = await learner(home);
    const sibling = await learner(home);
    const foreign = await learner(abroad);

    const usable = [
      await authorize(home, child, 'ACCEPTED_OFFER'),
      await authorize(home, child, 'EXISTING_ROSTER'),
      await authorize(home, child, 'ACCEPTED_OFFER'),
    ];
    const consumed = await authorize(home, child, 'ACCEPTED_OFFER');
    await enrol(home, child, consumed);
    const undecided = await authorize(home, child, 'APPLICATION_SCORE');
    const siblings = await authorize(home, sibling, 'ACCEPTED_OFFER');
    const foreigners = await authorize(abroad, foreign, 'ACCEPTED_OFFER');
    const unnamed = await db.prisma.enrolment_prerequisite_records.create({
      data: {
        tenant_id: home.tenantId,
        organization_id: home.organizationId,
        learner_id: child,
        prerequisite_kind: 'TRANSFER_LETTER',
        authorized_by: home.actorId,
      },
    });

    await expect(
      services
        .get(EnrolmentPrerequisiteKindReadsService)
        .published(home.tenantId, home.actorId, home.organizationId),
    ).resolves.toEqual({
      organization_id: home.organizationId,
      policy_version_id: policyId,
      prerequisite_kinds: KINDS,
    });

    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await list(home, child, { limit: 2, cursor });
      seen.push(...page.data.map((row) => row.id));
      cursor = page.next_cursor ?? undefined;
    } while (cursor && seen.length <= usable.length);
    expect(seen).toEqual([...usable].sort());

    for (const leftOut of [consumed, undecided, siblings, unnamed.id]) {
      await expect(enrol(home, child, leftOut)).rejects.toMatchObject({
        status: expect.any(Number),
      });
    }
    await expect(enrol(home, child, foreigners)).rejects.toMatchObject({
      response: { code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED' },
    });
    for (const recordId of seen) {
      await expect(enrol(home, child, recordId)).resolves.toMatchObject({
        prerequisite_record_id: recordId,
      });
    }
    await expect(list(home, child)).resolves.toEqual({
      data: [],
      pagination: 'LIVE_KEYSET',
      next_cursor: null,
      complete: true,
    });
  });

  it('leaves out another tenant’s and another school’s record by its own predicates', async () => {
    const child = await learner(home);
    const own = await authorize(home, child, 'ACCEPTED_OFFER');
    const row = {
      tenant_id: home.tenantId,
      organization_id: home.organizationId,
      learner_id: child,
      prerequisite_kind: 'ACCEPTED_OFFER',
      authorized_by: home.actorId,
    };
    // Each row differs from a listable one in one column only.
    const outside = [
      { ...row, id: randomUUID(), tenant_id: abroad.tenantId },
      { ...row, id: randomUUID(), organization_id: abroad.organizationId },
    ];
    await db.prisma.$transaction([
      db.prisma.$executeRaw`SET LOCAL session_replication_role = replica`,
      db.prisma.enrolment_prerequisite_records.createMany({ data: outside }),
    ]);
    await expect(
      db.prisma.enrolment_prerequisite_records.count({
        where: { learner_id: child },
      }),
    ).resolves.toBe(3);

    const page = await list(home, child);
    expect(page.data.map((record) => record.id)).toEqual([own]);
  });

  it('refuses another school’s holder and reads nothing of another tenant', async () => {
    const child = await learner(home);
    await authorize(home, child, 'ACCEPTED_OFFER');
    await expect(
      list({ ...home, actorId: abroad.actorId }, child),
    ).rejects.toMatchObject({ status: 403 });
    await expect(list(abroad, child)).rejects.toMatchObject({ status: 404 });
  });
});
