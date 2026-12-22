import type { Prisma } from '@prisma/client';
import { makeTvetPrisma } from './tvet-competency-prisma-mock.spec-helper';
import type { ProducerContext } from './tvet-producer-governance.helper';
import {
  approveAll,
  HOME,
  startScopeDatabase,
  uuid,
} from './tvet-producer-scope.spec-helper';
import {
  reviewProducerRequest,
  submitProducerRequest,
} from './tvet-producer-submission.helper';
import type { ProducerSubmission } from './tvet-producer-submission.types';

export { approveAll, HOME, uuid };

export const DRAFTER = uuid(30);
export const ASSESSOR_USER = uuid(31);
export const LEARNER_USER = uuid(32);
export const R = {
  staff: uuid(40),
  ruleVersion: uuid(41),
  student: uuid(42),
  enrollment: uuid(43),
  programme: uuid(44),
  attachment: uuid(45),
  partner: uuid(46),
};
export const AT = new Date('2026-06-01T00:00:00Z');

const table = (name: string, columns: string) =>
  `CREATE TABLE public.${name} (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid${columns});`;
// Only the columns the SQL names and no foreign keys, so that the query
// predicates alone decide which school a row belongs to.
const DDL = [
  'ALTER TABLE public.staff ADD COLUMN deleted_at timestamptz;',
  'ALTER TABLE public.students ADD COLUMN first_name text, ADD COLUMN last_name text;',
  table(
    'competency_assessor_qualifications',
    ', organization_id uuid, staff_id uuid, rule_version_id uuid, unit_key text, valid_from timestamptz, valid_until timestamptz, external boolean, granted_by uuid, created_at timestamptz DEFAULT now()',
  ),
  table(
    'competency_assessor_qualification_withdrawals',
    ', organization_id uuid, qualification_id uuid, effective_from timestamptz, withdrawn_by uuid, reason text, evidence_ref text',
  ),
  table(
    'tvet_placement_record_versions',
    ', organization_id uuid, attachment_id uuid, partner_id uuid, version_no int, withdrawn boolean, effective_from timestamptz, effective_until timestamptz, published_by uuid, reason text, evidence_ref text',
  ),
  table(
    'industry_attachments',
    ', student_id uuid, enrollment_id uuid, status text, start_date date, end_date date, site_partner_id uuid, created_at timestamptz DEFAULT now()',
  ),
  table('industry_partners', ', company_name text'),
  table('student_program_enrollments', ', student_id uuid, program_id uuid'),
].join('\n');

export function startRecordsDatabase() {
  const base = startScopeDatabase();

  async function reset() {
    await base.reset();
    await base.send(DDL);
    const home = base.at(HOME);
    await base.insert('staff', {
      id: R.staff,
      ...home,
      user_id: ASSESSOR_USER,
    });
    await base.insert('competency_rule_versions', {
      id: R.ruleVersion,
      ...home,
      approved_at: new Date('2026-01-01T00:00:00Z'),
    });
    await base.insert('programs', { id: R.programme, ...home });
    await base.insert('students', {
      id: R.student,
      ...home,
      profile_id: LEARNER_USER,
      first_name: 'Test',
      last_name: 'Learner',
    });
    await base.insert('student_program_enrollments', {
      id: R.enrollment,
      tenant_id: HOME.tenantId,
      student_id: R.student,
      program_id: R.programme,
    });
    await base.insert('industry_attachments', {
      id: R.attachment,
      tenant_id: HOME.tenantId,
      student_id: R.student,
      enrollment_id: R.enrollment,
      status: 'approved',
      start_date: '2026-03-01',
      end_date: '2026-05-01',
    });
    await base.insert('industry_partners', {
      id: R.partner,
      tenant_id: HOME.tenantId,
      company_name: 'Partner',
    });
  }

  const rows = (sql: string, values: unknown[] = []) =>
    base.send(sql, values) as Promise<Record<string, unknown>[]>;

  /** The reader's two model calls, answered from the same database. */
  const prisma = Object.assign(makeTvetPrisma(), {
    $queryRaw: jest
      .fn()
      .mockImplementation((query: Prisma.Sql) =>
        base.send(query.text, query.values),
      ),
  });
  prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue(null);
  prisma.competency_assessor_qualifications.findMany.mockImplementation(
    async ({
      where,
      take,
    }: {
      where: Record<string, string>;
      take: number;
    }) => {
      const keys = Object.keys(where);
      const found = await rows(
        `SELECT * FROM public.competency_assessor_qualifications WHERE ${keys
          .map((key, i) => `${key}=$${i + 1}`)
          .join(' AND ')} ORDER BY valid_from DESC LIMIT ${take}`,
        keys.map((key) => where[key]),
      );
      return found.map((row) => ({
        ...row,
        valid_from: new Date(row.valid_from as string),
        valid_until: row.valid_until
          ? new Date(row.valid_until as string)
          : null,
      }));
    },
  );

  const as = (actorId: string): ProducerContext => ({ ...HOME, actorId });
  const submit = (submission: ProducerSubmission) =>
    submitProducerRequest(
      base.store,
      as(submission.input.authorId),
      submission,
    );
  /** Draft by DRAFTER, decision by HOME.actorId, who is a named approver. */
  async function publish(submission: ProducerSubmission, reviewId: string) {
    await submit(submission);
    return reviewProducerRequest(
      base.store,
      HOME,
      {
        intentId: reviewId,
        submissionId: submission.input.intentId,
        decision: 'approve',
        reason: 'Checked',
        evidenceRef: 'review-evidence',
      },
      approveAll,
    );
  }

  return { ...base, reset, rows, prisma, as, submit, publish };
}

const window = (intentId: string, from: string, until: string | null) => ({
  intentId,
  authorId: DRAFTER,
  reason: 'Certificate seen',
  evidenceRef: 'evidence-1',
  effectiveFrom: new Date(from),
  effectiveUntil: until === null ? null : new Date(until),
});

export const grant = (
  intentId = uuid(50),
  from = '2026-01-01T00:00:00Z',
  until: string | null = null,
): ProducerSubmission => ({
  family: 'competency_assessor_qualifications',
  input: {
    ...window(intentId, from, until),
    action: 'grant',
    staffId: R.staff,
    ruleVersionId: R.ruleVersion,
    unitKey: 'unit-1',
    external: false,
  },
});

export const withdrawal = (
  qualificationId = uuid(50),
  intentId = uuid(60),
  from = '2026-02-01T00:00:00Z',
): ProducerSubmission => ({
  family: 'competency_assessor_qualifications',
  input: {
    ...window(intentId, from, null),
    action: 'withdraw',
    qualificationId,
  },
});

export const record = (
  intentId = uuid(70),
  extra: {
    baseVersion?: number;
    withdrawn?: boolean;
    from?: string;
    until?: string | null;
  } = {},
): ProducerSubmission => ({
  family: 'placement_records',
  input: {
    ...window(
      intentId,
      extra.from ?? '2026-01-01T00:00:00Z',
      extra.until ?? null,
    ),
    attachmentId: R.attachment,
    partnerId: R.partner,
    baseVersion: extra.baseVersion ?? 0,
    withdrawn: extra.withdrawn ?? false,
  },
});
