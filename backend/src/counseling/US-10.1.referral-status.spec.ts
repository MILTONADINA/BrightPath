import { HttpException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingCaseNotesService } from './counseling-case-notes.service';
import { CounselingCaseSummaryService } from './counseling-case-summary.service';
import { CounselingDisclosureService } from './counseling-disclosure.service';
import { referralRequestDigest } from './counseling-referral.helper';
import { CounselingReferralsService } from './counseling-referrals.service';
import { CreateReferralDto, ReferralStatusDto } from './dto/referral.dto';
import { RequestDisclosureDto } from './dto/disclosure.dto';

/**
 * US-10.1: refer a learner with minimum data and see status only.
 * Scenarios BP-COUNSEL-CASE-PRIVACY-AC-001 and BP-COUNSEL-REFERRAL-AC-001.
 */
const TENANT = '10000000-0000-4000-8000-0000000010a1';
const SCHOOL = '20000000-0000-4000-8000-0000000010d1';
const TEACHER = '30000000-0000-4000-8000-0000000010a2';
const STAFF = '40000000-0000-4000-8000-0000000010a2';
const LEARNER = '50000000-0000-4000-8000-0000000010b1';
const CASE_ID = '60000000-0000-4000-8000-0000000010e2';
const INTENT = '70000000-0000-4000-8000-0000000010f1';

const teacher: CounselingActor = { tenantId: TENANT, actorId: TEACHER };

/** Fields that must never appear in the referrer's projection. */
const FORBIDDEN_FIELDS = [
  'notes',
  'note',
  'body',
  'risk',
  'risk_label',
  'risk_score',
  'grade',
  'grades',
  'attendance',
  'health',
  'finance',
  'reason_short',
  'category_code',
  'learner_id',
  'case_id',
  'request_digest',
  'intent_id',
];

const referral = (over: Partial<CreateReferralDto> = {}): CreateReferralDto =>
  ({
    learner_id: LEARNER,
    category_code: 'wellbeing',
    reason_short: 'Seems withdrawn this week',
    intent_id: INTENT,
    ...over,
  }) as CreateReferralDto;

/**
 * An in-memory referral table. The stored row carries every column a careless
 * projection could leak (reason, category, learner, digest).
 */
function referralHarness() {
  const rows: Record<string, unknown>[] = [];
  const tx = {
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: SCHOOL }),
    },
    staff: { findFirst: jest.fn().mockResolvedValue({ id: STAFF }) },
    student_enrollments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'enrolment-1' }),
    },
    counseling_referrals: {
      findFirst: jest.fn(({ where }: { where: { intent_id: string } }) =>
        Promise.resolve(
          rows.find((row) => row.intent_id === where.intent_id) ?? null,
        ),
      ),
      findMany: jest.fn(() => Promise.resolve([...rows])),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: `referral-${rows.length + 1}`,
          status: 'submitted',
          status_at: new Date('2026-11-12T08:00:00.000Z'),
          created_at: new Date('2026-11-12T08:00:00.000Z'),
          ...data,
        };
        rows.push(row);
        return Promise.resolve(row);
      }),
    },
  };
  const prisma = { ...tx, $transaction: jest.fn((cb) => cb(tx)) };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = {
    has: jest.fn(
      (_tenant: string, _school: string, _actor: string, id: string) =>
        Promise.resolve(id === 'counseling.referral.create'),
    ),
  };
  const service = new CounselingReferralsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    capability as unknown as CounselingCapabilityService,
  );
  return { service, tx, rows, audit };
}

/**
 * The teacher holds only the referral capability: every case read finds the
 * case, then fails on the capability and gets the existence-hiding 404.
 */
function caseHarness() {
  const prisma = {
    counseling_cases: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: CASE_ID, organization_id: SCHOOL }),
    },
    counseling_case_assignments: { findFirst: jest.fn() },
    counseling_case_note_versions: { findMany: jest.fn() },
    counseling_disclosures: { findFirst: jest.fn(), create: jest.fn() },
    counseling_policy_versions: { findFirst: jest.fn() },
  };
  const tx = prisma;
  const withTx = { ...prisma, $transaction: jest.fn((cb) => cb(tx)) };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = {
    has: jest.fn(
      (_tenant: string, _school: string, _actor: string, id: string) =>
        Promise.resolve(id === 'counseling.referral.create'),
    ),
  } as unknown as CounselingCapabilityService;
  const encryption = { encrypt: jest.fn(), decrypt: jest.fn() };
  return {
    prisma,
    audit,
    notes: new CounselingCaseNotesService(
      withTx as never,
      encryption as never,
      audit as unknown as AuditService,
      capability,
    ),
    summary: new CounselingCaseSummaryService(
      withTx as unknown as PrismaService,
      audit as unknown as AuditService,
      capability,
    ),
    disclosure: new CounselingDisclosureService(
      withTx as unknown as PrismaService,
      audit as unknown as AuditService,
      capability,
    ),
  };
}

async function refusalBody(run: Promise<unknown>): Promise<unknown> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(HttpException);
    const http = error as HttpException;
    expect(http.getStatus()).toBe(404);
    return http.getResponse();
  }
  throw new Error('expected a refusal');
}

function expectStatusOnly(projection: ReferralStatusDto): void {
  expect(Object.keys(projection).sort()).toEqual(['id', 'status', 'status_at']);
  for (const field of FORBIDDEN_FIELDS) {
    expect(projection).not.toHaveProperty(field);
  }
  expect(JSON.stringify(projection)).not.toContain('withdrawn');
}

describe('US-10.1 BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status', () => {
  it('a referrer may create a minimum referral and see permitted status', async () => {
    const { service } = referralHarness();
    const created = await service.createReferral(teacher, referral());
    expectStatusOnly(created);
    expect(created.status).toBe('submitted');

    const page = await service.listMine(teacher, { limit: 25 });
    expect(page.items).toHaveLength(1);
    page.items.forEach(expectStatusOnly);
  });

  it('cannot read counseling notes: the note list is the non-revealing case 404', async () => {
    const h = caseHarness();
    const body = await refusalBody(
      h.notes.listNotes(teacher, CASE_ID, { limit: 25 }),
    );
    expect(body).toEqual({
      statusCode: 404,
      error: 'Not Found',
      code: ErrorCode.COUNSELING_CASE_NOT_FOUND,
      message: 'Counseling case not found.',
    });
    expect(JSON.stringify(body)).not.toContain(CASE_ID);
    expect(
      h.prisma.counseling_case_note_versions.findMany,
    ).not.toHaveBeenCalled();
    expect(
      h.prisma.counseling_case_assignments.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('cannot read the case summary or a risk indicator: the summary is the same 404', async () => {
    const h = caseHarness();
    const noteBody = await refusalBody(
      h.notes.listNotes(teacher, CASE_ID, { limit: 25 }),
    );
    const summaryBody = await refusalBody(
      h.summary.readSummary(teacher, CASE_ID),
    );
    expect(summaryBody).toEqual(noteBody);
    expect(h.audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: {
          scope: 'case_denied',
          operation: 'counseling.case.read',
          category: 'case',
          purpose: 'counseling.case.read',
        },
      }),
    );
  });

  it('emergency disclosure requires separately authorized purpose', async () => {
    const h = caseHarness();
    const emergency = {
      urgency: 'EMERGENCY',
      reason: 'urgent',
      recipient: 'district office',
      fields: ['status'],
      intent_id: INTENT,
    } as RequestDisclosureDto;
    await refusalBody(
      h.disclosure.requestDisclosure(teacher, CASE_ID, emergency),
    );
    expect(h.prisma.counseling_disclosures.create).not.toHaveBeenCalled();
    expect(
      h.prisma.counseling_policy_versions.findFirst,
    ).not.toHaveBeenCalled();
  });
});

describe('US-10.1 BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated', () => {
  it('duplicate submission yields one referral', async () => {
    const { service, tx, rows } = referralHarness();
    const first = await service.createReferral(teacher, referral());
    const second = await service.createReferral(teacher, referral());
    expect(tx.counseling_referrals.create).toHaveBeenCalledTimes(1);
    expect(rows).toHaveLength(1);
    expect(second).toEqual(first);
  });

  it('a teacher referral cannot reveal professional notes or unrelated health/finance data', async () => {
    const { service } = referralHarness();
    const created = await service.createReferral(teacher, referral());
    expectStatusOnly(created);
    const page = await service.listMine(teacher, { limit: 25 });
    for (const item of page.items) expectStatusOnly(item);
  });

  it('false-risk classifications never arise from attendance or grades: no grade, attendance, health or finance table is read', async () => {
    const { service, tx } = referralHarness();
    await service.createReferral(teacher, referral());
    // The referral path touches only the learner, staff, enrolment and referral tables.
    expect(Object.keys(tx).sort()).toEqual([
      'counseling_referrals',
      'staff',
      'student_enrollments',
      'students',
    ]);
    expect(tx.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ select: { organization_id: true } }),
    );
  });

  it('keeps the stored digest bound to learner, category and reason only', () => {
    expect(referralRequestDigest(referral())).not.toBe(
      referralRequestDigest(referral({ reason_short: 'other text' })),
    );
    expect(referralRequestDigest(referral())).toBe(
      referralRequestDigest(referral({ intent_id: 'another-intent' })),
    );
  });
});
