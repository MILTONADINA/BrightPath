/**
 * The two school record modules over the real school-named adapter (feature 55
 * GR-02, feature 30 FR-026): a named person publishes; the drafter, an unnamed
 * person, another school and a nomination revoked before the write are refused.
 * Drafting stays refused: no drafting capability exists for these records.
 */
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import {
  ADMIN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { KcseResultsModule } from '../../analytics/governed-kcse-results.module';
import { KcseResultsService } from '../../analytics/governed-kcse-results.service';
import { EvidenceHoldsModule } from '../../files/usage/governed-evidence-holds.module';
import { EvidenceHoldsService } from '../../files/usage/governed-evidence-holds.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  MemoryTable,
  governedMemory,
} from './testing/governed-memory.spec-helper';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';

// Not yet on the closed list: see wave-f-families.spec-helper.
jest.mock('../../approver-grants/approver-families', () =>
  jest
    .requireActual<typeof import('../../wiring/wave-f-families.spec-helper')>(
      '../../wiring/wave-f-families.spec-helper',
    )
    .familiesWith('evidence_hold', 'national_exam_result'),
);

const STUDENT = '40000000-0000-4000-8000-000000000001';
const SUBJECT = '40000000-0000-4000-8000-000000000002';
const INTENT = '40000000-0000-4000-8000-000000000003';
const DRAFT = '40000000-0000-4000-8000-000000000004';
const scope = { tenantId: TENANT, organizationId: SCHOOL };

function setup() {
  const w = world();
  const governed = governedMemory({
    students: new MemoryTable(),
    subjects: new MemoryTable(),
  });
  governed.students.rows.push({
    id: STUDENT,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    deleted_at: null,
  });
  governed.subjects.rows.push({ id: SUBJECT, tenant_id: TENANT });
  // A draft entered by ADMIN, waiting for a named person.
  governed.school_record_drafts.rows.push({
    id: DRAFT,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    family: 'national_exam_result',
    record_key: 'k',
    version: 1,
    drafted_by: ADMIN,
    drafted_at: new Date(),
    intent_id: 'draft-intent',
    request_digest: 'd',
    exam_result: {
      action: 'RECORD',
      student_id: STUDENT,
      subject_id: SUBJECT,
      exam_year: 2030,
      mean_score: null,
      grade: 'G1',
      points: 7,
      stream: null,
    },
  });
  const db = {
    ...w.db,
    students: governed.students,
    subjects: governed.subjects,
    school_record_drafts: governed.school_record_drafts,
    school_governed_record_publications:
      governed.school_governed_record_publications,
    $transaction: <R>(run: (tx: unknown) => Promise<R>): Promise<R> => run(db),
  };
  const nominate = (family: string, principal = PERSON) =>
    w.nominated({
      principal_id: principal,
      operations: [`school.named_approver.${family}`],
      effective_to: null,
    });
  return { w, db, nominate, governed };
}

async function serviceOf<T>(
  module: typeof KcseResultsModule | typeof EvidenceHoldsModule,
  service: new (...args: never[]) => T,
  db: object,
): Promise<T> {
  const compiled = await Test.createTestingModule({ imports: [module] })
    .overrideProvider(PrismaService)
    .useValue(asPrisma(db))
    .compile();
  const context = ContextIdFactory.create();
  compiled.registerRequestByContextId({ user: { tenant_id: TENANT } }, context);
  return compiled.resolve(service, context);
}

const refusedWith = (code: string) => ({ response: { code } });

describe('national exam results over the school-named approver', () => {
  const publish = (s: KcseResultsService, person: string) =>
    s.publish(scope, person, INTENT, DRAFT);

  it('a named person publishes; an unnamed person is refused', async () => {
    const t = setup();
    t.nominate('national_exam_result');
    const service = await serviceOf(
      KcseResultsModule,
      KcseResultsService,
      t.db,
    );
    await expect(publish(service, OTHER)).rejects.toMatchObject(
      refusedWith('GOVERNED_APPROVER_NOT_NAMED'),
    );
    await expect(publish(service, PERSON)).resolves.toMatchObject({
      id: DRAFT,
    });
    expect(t.governed.school_governed_record_publications.rows).toHaveLength(1);
  });

  it('the drafter cannot publish their own record even when named', async () => {
    const t = setup();
    t.nominate('national_exam_result', ADMIN);
    const service = await serviceOf(
      KcseResultsModule,
      KcseResultsService,
      t.db,
    );
    await expect(publish(service, ADMIN)).rejects.toMatchObject(
      refusedWith('GOVERNED_SELF_APPROVAL_REFUSED'),
    );
    expect(t.governed.school_governed_record_publications.rows).toHaveLength(0);
  });

  it('a name for another family or another school admits nobody', async () => {
    const t = setup();
    t.nominate('evidence_hold');
    t.w.nominated({
      organization_id: SIBLING,
      operations: ['school.named_approver.national_exam_result'],
    });
    const service = await serviceOf(
      KcseResultsModule,
      KcseResultsService,
      t.db,
    );
    await expect(publish(service, PERSON)).rejects.toMatchObject(
      refusedWith('GOVERNED_APPROVER_NOT_NAMED'),
    );
  });

  it('rechecks under the school lock: a nomination revoked during the wait publishes nothing', async () => {
    const t = setup();
    const grant = t.nominate('national_exam_result');
    t.w.db.$executeRaw.mockImplementationOnce(() => {
      t.w.db.access_grant_revocations.rows.push({
        grant_id: grant.id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        revoked_at: new Date(),
      });
      return Promise.resolve(1);
    });
    const service = await serviceOf(
      KcseResultsModule,
      KcseResultsService,
      t.db,
    );
    await expect(publish(service, PERSON)).rejects.toMatchObject(
      refusedWith('GOVERNED_APPROVER_NOT_NAMED'),
    );
    expect(t.governed.school_governed_record_publications.rows).toHaveLength(0);
  });

  it('nobody can draft: no drafting capability exists for these records', async () => {
    const t = setup();
    t.nominate('national_exam_result');
    const service = await serviceOf(
      KcseResultsModule,
      KcseResultsService,
      t.db,
    );
    await expect(
      service.draft(scope, PERSON, INTENT, {
        organizationId: SCHOOL,
        action: 'RECORD',
        studentId: STUDENT,
        subjectId: SUBJECT,
        year: 2030,
      }),
    ).rejects.toMatchObject(refusedWith('GOVERNED_DRAFTER_NOT_AUTHORIZED'));
  });
});

describe('evidence holds over the school-named approver', () => {
  it('a named person passes the approval check; an unnamed person does not', async () => {
    const t = setup();
    t.nominate('evidence_hold');
    const service = await serviceOf(
      EvidenceHoldsModule,
      EvidenceHoldsService,
      t.db,
    );
    const publish = (person: string) =>
      service.publish(scope, person, INTENT, DRAFT);
    await expect(publish(OTHER)).rejects.toMatchObject(
      refusedWith('GOVERNED_APPROVER_NOT_NAMED'),
    );
    // Past the approval: the only draft here belongs to another family.
    await expect(publish(PERSON)).rejects.toMatchObject(
      refusedWith('GOVERNED_RECORD_NOT_FOUND'),
    );
  });
});
