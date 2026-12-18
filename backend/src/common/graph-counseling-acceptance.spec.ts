import { HttpException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import type { CounselingActor } from '../counseling/counseling-actor';
import {
  COUNSELING_CAPABILITY,
  type CounselingCapabilityService,
} from '../counseling/counseling-capability.service';
import { CounselingCaseNotesService } from '../counseling/counseling-case-notes.service';
import { CounselingCaseOpenService } from '../counseling/counseling-case-open.service';
import { CounselingCaseSummaryService } from '../counseling/counseling-case-summary.service';
import { CounselingDisclosureService } from '../counseling/counseling-disclosure.service';
import { CounselingReferralsService } from '../counseling/counseling-referrals.service';
import { CounselingSafeguardingService } from '../counseling/counseling-safeguarding.service';
import { CounselingSafetyActionService } from '../counseling/counseling-safety-action.service';
import { CounselingShareRecheckService } from '../counseling/counseling-share-recheck.service';
import { CounselingSupportActionService } from '../counseling/counseling-support-action.service';
import type { CreateCaseNoteDto } from '../counseling/dto/case-note.dto';
import type { RequestDisclosureDto } from '../counseling/dto/disclosure.dto';
import type { CreateReferralDto } from '../counseling/dto/referral.dto';
import type { PlaceHoldDto } from '../counseling/dto/safeguarding.dto';
import type {
  SafetyActionDto,
  ShareSupportActionDto,
} from '../counseling/dto/support-plan.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * BPA-COUNSELING D5 acceptance (features/feature-10-counseling.md, graph task
 * PRODUCT-D5-BPA-COUNSELING). Each case runs one whole Gherkin scenario across
 * the real counseling services. The fake below applies Prisma-style `where`,
 * `select`, `orderBy` and cursor paging to in-memory rows, so the services'
 * own tenant, school, capability and assignment predicates decide every
 * outcome. Capabilities come from an explicit grant table (OWNER-GRANT-001 is
 * open, so the production source grants nothing); no role label is consulted.
 */
const TENANT_A = '10000000-0000-4000-8000-0000000d5a01';
const TENANT_B = '10000000-0000-4000-8000-0000000d5a02';
const S1 = '20000000-0000-4000-8000-0000000d5d01';
const S2 = '20000000-0000-4000-8000-0000000d5d02';
const LEARNER_L = '50000000-0000-4000-8000-0000000d5b01';
const LEARNER_B = '50000000-0000-4000-8000-0000000d5b02';
const TEACHER_T = '30000000-0000-4000-8000-0000000d5a11';
const TEACHER_NEW = '30000000-0000-4000-8000-0000000d5a12';
const TEACHER_B = '30000000-0000-4000-8000-0000000d5a13';
const COUNSELLOR_C = '30000000-0000-4000-8000-0000000d5a14';
const ADMIN_M = '30000000-0000-4000-8000-0000000d5a15';
const AUTHORIZER_D = '30000000-0000-4000-8000-0000000d5a16';
const TRIAGE_LEAD = '30000000-0000-4000-8000-0000000d5a17';
const UNASSIGNED_P = '30000000-0000-4000-8000-0000000d5a18';
const RECIPIENT_R = '30000000-0000-4000-8000-0000000d5a19';
const NOTE_V1 = 'SENTINEL-NOTE-V1 learner disclosed family conflict';
const NOTE_V2 = 'SENTINEL-NOTE-V2 corrected: conflict with a sibling';
const ACTION_TEXT = 'SENTINEL-ACTION seat near the door during tests';
const REASON = 'Seems withdrawn this week';

const actor = (actorId: string, tenantId = TENANT_A): CounselingActor => ({
  tenantId,
  actorId,
});
const T = actor(TEACHER_T);
const C = actor(COUNSELLOR_C);
const M = actor(ADMIN_M);
const D = actor(AUTHORIZER_D);
const LEAD = actor(TRIAGE_LEAD);
const P = actor(UNASSIGNED_P);
const R = actor(RECIPIENT_R);

let seq = 0;
const uuid = (tag: number) =>
  `90000000-0000-4000-8000-${String(tag).padStart(12, '0')}`;

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
type Order = Record<string, 'asc' | 'desc'>;

function isOperator(want: object): boolean {
  return ['in', 'lte', 'not'].some((op) => op in want);
}

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    const have = row[key];
    if (want === undefined) return true;
    if (want === null) return have == null;
    if (want instanceof Date) {
      return have instanceof Date && have.getTime() === want.getTime();
    }
    if (typeof want === 'object' && isOperator(want)) {
      const op = want as { in?: unknown[]; lte?: Date };
      if (op.in) return op.in.includes(have);
      if (op.lte) return have instanceof Date && have <= op.lte;
      return false;
    }
    if (typeof want === 'object') {
      return (
        typeof have === 'object' &&
        have !== null &&
        matches(have as Row, want as Where)
      );
    }
    return have === want;
  });
}

function project(row: Row, select?: Record<string, boolean>): Row {
  if (!select) return { ...row };
  return Object.fromEntries(Object.keys(select).map((k) => [k, row[k]]));
}

function sortRows(rows: Row[], orderBy?: Order | Order[]): Row[] {
  const keys = orderBy ? (Array.isArray(orderBy) ? orderBy : [orderBy]) : [];
  return [...rows].sort((a, b) => {
    for (const order of keys) {
      const [key, dir] = Object.entries(order)[0];
      const av = a[key] as number | string | Date;
      const bv = b[key] as number | string | Date;
      if (av < bv) return dir === 'asc' ? -1 : 1;
      if (av > bv) return dir === 'asc' ? 1 : -1;
    }
    return 0;
  });
}

interface FindArgs {
  where?: Where;
  select?: Record<string, boolean>;
  orderBy?: Order | Order[];
  take?: number;
  cursor?: { id: string };
  skip?: number;
}

/** One table: the Prisma delegate calls the counseling services make. */
function table(defaults: () => Row = () => ({})) {
  const rows: Row[] = [];
  const find = ({ where, orderBy, cursor, skip, take }: FindArgs) => {
    let hit = sortRows(
      rows.filter((r) => matches(r, where)),
      orderBy,
    );
    if (cursor) hit = hit.slice(hit.findIndex((r) => r.id === cursor.id));
    if (skip) hit = hit.slice(skip);
    return take === undefined ? hit : hit.slice(0, take);
  };
  return {
    rows,
    findFirst: jest.fn(async (args: FindArgs = {}) => {
      const [row] = find({ ...args, take: 1 });
      return row ? project(row, args.select) : null;
    }),
    findMany: jest.fn(async (args: FindArgs = {}) =>
      find(args).map((row) => project(row, args.select)),
    ),
    create: jest.fn(async ({ data }: { data: Row }) => {
      seq += 1;
      const row = {
        id: uuid(seq),
        created_at: new Date(Date.UTC(2026, 10, 12, 8, 0, seq)),
        ...defaults(),
        ...data,
      };
      rows.push(row);
      return { ...row };
    }),
    updateMany: jest.fn(
      async ({ where, data }: { where: Where; data: Row }) => {
        const hit = rows.filter((r) => matches(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      },
    ),
    update: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  };
}

function world() {
  seq = 0;
  const now = () => new Date('2026-11-12T08:00:00.000Z');
  const db = {
    students: table(),
    staff: table(),
    student_enrollments: table(),
    // Learner L's attendance and grades trend downward; nothing may read them.
    attendance_records: table(),
    grades: table(),
    counseling_referrals: table(() => ({
      status: 'submitted',
      status_at: now(),
    })),
    counseling_cases: table(),
    counseling_case_assignments: table(() => ({
      effective_from: now(),
      effective_to: null,
    })),
    counseling_case_note_versions: table(),
    counseling_policy_versions: table(),
    counseling_disclosures: table(() => ({
      state: 'PENDING',
      decided_by: null,
      decision_intent_id: null,
      decision_digest: null,
      decided_at: null,
    })),
    counseling_support_actions: table(() => ({ revoked_at: null })),
    counseling_safety_actions: table(),
    counseling_safeguarding_holds: table(() => ({
      state: 'ACTIVE',
      placed_at: now(),
      released_at: null,
      expires_at: null,
    })),
  };
  db.students.rows.push(
    {
      id: LEARNER_L,
      tenant_id: TENANT_A,
      organization_id: S1,
      deleted_at: null,
    },
    {
      id: LEARNER_B,
      tenant_id: TENANT_B,
      organization_id: S2,
      deleted_at: null,
    },
  );
  const staff = (id: string, user: string, tenant = TENANT_A, org = S1) =>
    db.staff.rows.push({
      id,
      tenant_id: tenant,
      organization_id: org,
      user_id: user,
    });
  staff('staff-t', TEACHER_T);
  staff('staff-new', TEACHER_NEW);
  staff('staff-c', COUNSELLOR_C);
  staff('staff-p', UNASSIGNED_P);
  staff('staff-b', TEACHER_B, TENANT_B, S2);
  db.student_enrollments.rows.push({
    id: 'enrolment-l',
    tenant_id: TENANT_A,
    student_id: LEARNER_L,
    deleted_at: null,
    class_sections: { class_teacher_id: 'staff-t' },
  });
  db.attendance_records.rows.push(
    { student_id: LEARNER_L, status: 'absent' },
    { student_id: LEARNER_L, status: 'absent' },
  );
  db.grades.rows.push({ student_id: LEARNER_L, score: 31 });
  db.counseling_policy_versions.rows.push({
    tenant_id: TENANT_A,
    organization_id: S1,
    version: 1,
    lawful_bases: ['VITAL_INTEREST', 'LEGAL_OBLIGATION'],
    separation_of_duty_required: true,
  });

  const grants: Record<string, string[]> = {
    [TEACHER_T]: [COUNSELING_CAPABILITY.REFERRAL_CREATE],
    [TEACHER_B]: [COUNSELING_CAPABILITY.REFERRAL_CREATE],
    // M holds the legacy ADMIN label in the identity layer; it grants nothing.
    [ADMIN_M]: [],
    [TRIAGE_LEAD]: [
      COUNSELING_CAPABILITY.CASE_OPEN,
      COUNSELING_CAPABILITY.SAFEGUARDING_RELEASE,
    ],
    [COUNSELLOR_C]: [
      COUNSELING_CAPABILITY.CASE_READ,
      COUNSELING_CAPABILITY.NOTE_READ,
      COUNSELING_CAPABILITY.NOTE_WRITE,
      COUNSELING_CAPABILITY.PLAN_WRITE,
      COUNSELING_CAPABILITY.SAFETY_ACT,
      COUNSELING_CAPABILITY.DISCLOSE_REQUEST,
      COUNSELING_CAPABILITY.DISCLOSE_AUTHORIZE,
      COUNSELING_CAPABILITY.SAFEGUARDING_READ,
      COUNSELING_CAPABILITY.SAFEGUARDING_HOLD,
    ],
    // P holds the professional capabilities but no assignment to case K.
    [UNASSIGNED_P]: [
      COUNSELING_CAPABILITY.CASE_READ,
      COUNSELING_CAPABILITY.NOTE_READ,
      COUNSELING_CAPABILITY.SAFEGUARDING_READ,
    ],
    [AUTHORIZER_D]: [COUNSELING_CAPABILITY.DISCLOSE_AUTHORIZE],
    [RECIPIENT_R]: [COUNSELING_CAPABILITY.DISCLOSE_RECEIVE],
  };
  const schoolOf: Record<string, [string, string]> = {
    [TEACHER_B]: [TENANT_B, S2],
  };
  const holds = (tenant: string, school: string, principal: string) => {
    const [t, s] = schoolOf[principal] ?? [TENANT_A, S1];
    return tenant === t && school === s;
  };
  const capability = {
    has: jest.fn(
      async (tenant: string, school: string, principal: string, id: string) =>
        holds(tenant, school, principal) &&
        (grants[principal] ?? []).includes(id),
    ),
    organizationsWith: jest.fn(
      async (tenant: string, principal: string, id: string) => {
        const [t, s] = schoolOf[principal] ?? [TENANT_A, S1];
        return tenant === t && (grants[principal] ?? []).includes(id)
          ? [s]
          : [];
      },
    ),
  } as unknown as CounselingCapabilityService;
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const auditService = audit as unknown as AuditService;
  const encryption = {
    encrypt: jest.fn((text: string) => `enc(${text})`),
    decrypt: jest.fn((text: string) => text.slice(4, -1)),
  };
  const prisma = {
    ...db,
    $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
  } as unknown as PrismaService & typeof db;
  return {
    db,
    audit,
    grants,
    referrals: new CounselingReferralsService(prisma, auditService, capability),
    open: new CounselingCaseOpenService(prisma, auditService, capability),
    notes: new CounselingCaseNotesService(
      prisma,
      encryption as never,
      auditService,
      capability,
    ),
    summary: new CounselingCaseSummaryService(prisma, auditService, capability),
    disclosure: new CounselingDisclosureService(
      prisma,
      auditService,
      capability,
    ),
    share: new CounselingSupportActionService(
      prisma,
      encryption as never,
      auditService,
      capability,
    ),
    safety: new CounselingSafetyActionService(prisma, auditService, capability),
    recheck: new CounselingShareRecheckService(prisma, auditService),
    safeguarding: new CounselingSafeguardingService(
      prisma,
      auditService,
      capability,
    ),
  };
}

type World = ReturnType<typeof world>;

const referralDto = (over: Partial<CreateReferralDto> = {}) =>
  ({
    learner_id: LEARNER_L,
    category_code: 'wellbeing',
    reason_short: REASON,
    intent_id: uuid(9001),
    ...over,
  }) as CreateReferralDto;

/** Background: T refers L, the triage lead opens case K assigned to C, C writes note N. */
async function caseK(w: World): Promise<{ caseId: string; noteId: string }> {
  const referral = await w.referrals.createReferral(T, referralDto());
  const opened = await w.open.openCase(LEAD, referral.id, {
    assignee_principal_id: COUNSELLOR_C,
    intent_id: uuid(9002),
  });
  const note = await w.notes.appendNote(C, opened.id, {
    body: NOTE_V1,
    intent_id: uuid(9003),
  } as CreateCaseNoteDto);
  return { caseId: opened.id, noteId: note.id };
}

async function failure(run: Promise<unknown>): Promise<HttpException> {
  const err = await run.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(HttpException);
  return err as HttpException;
}

const CASE_404 = {
  statusCode: 404,
  error: 'Not Found',
  code: ErrorCode.COUNSELING_CASE_NOT_FOUND,
  message: 'Counseling case not found.',
};

const code = (err: HttpException) => (err as DomainException).code;

/** Nothing a referrer receives may carry note, reason, risk or learner data. */
function expectNothingConfidential(value: unknown, caseId: string): void {
  const text = JSON.stringify(value);
  for (const leak of [NOTE_V1, NOTE_V2, REASON, LEARNER_L, caseId]) {
    expect(text).not.toContain(leak);
  }
  for (const key of ['risk', 'risk_label', 'risk_score', 'notes', 'body']) {
    expect(text).not.toContain(`"${key}"`);
  }
}

describe('counseling acceptance', () => {
  it('BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status', async () => {
    const w = world();
    const { caseId } = await caseK(w);

    // Partitions: the referral, case, note and disclosure are separate tables.
    expect(w.db.counseling_referrals.rows[0]).not.toHaveProperty('body');
    expect(w.db.counseling_cases.rows[0]).not.toHaveProperty('reason_short');
    expect(w.db.counseling_case_note_versions.rows[0].body_encrypted).toBe(
      `enc(${NOTE_V1})`,
    );

    // T lists her referrals: the permitted status projection only.
    const page = await w.referrals.listMine(T, { limit: 25 });
    expect(page.items).toHaveLength(1);
    expect(Object.keys(page.items[0]).sort()).toEqual([
      'id',
      'status',
      'status_at',
    ]);
    expect(page.items[0].status).toBe('submitted');
    expectNothingConfidential(page, caseId);

    // T requests the notes and the case summary (the only case-level view,
    // which is where a risk indicator would live): the same existence-hiding 404.
    const notes = await failure(w.notes.listNotes(T, caseId, { limit: 25 }));
    const summary = await failure(w.summary.readSummary(T, caseId));
    expect(notes.getResponse()).toEqual(CASE_404);
    expect(summary.getResponse()).toEqual(CASE_404);

    // No grade, finance, health or attendance value was read at any step.
    expect(w.db.attendance_records.findMany).not.toHaveBeenCalled();
    expect(w.db.attendance_records.findFirst).not.toHaveBeenCalled();
    expect(w.db.grades.findMany).not.toHaveBeenCalled();
    expect(w.db.grades.findFirst).not.toHaveBeenCalled();

    // Emergency disclosure without the separate purpose: T has no request
    // capability (404); C has it but no lawful basis (422); D's authorize
    // capability does not let D request. Nothing is recorded.
    const emergency = {
      urgency: 'EMERGENCY',
      reason: 'urgent',
      recipient: 'District office',
      fields: ['case_summary', 'notes'],
      intent_id: uuid(9101),
    } as RequestDisclosureDto;
    const byT = await failure(
      w.disclosure.requestDisclosure(T, caseId, emergency),
    );
    expect(byT.getResponse()).toEqual(CASE_404);
    const byC = await failure(
      w.disclosure.requestDisclosure(C, caseId, emergency),
    );
    expect(code(byC)).toBe(ErrorCode.COUNSELING_DISCLOSURE_INCOMPLETE);
    const byD = await failure(
      w.disclosure.requestDisclosure(D, caseId, {
        ...emergency,
        lawful_basis_code: 'VITAL_INTEREST',
      }),
    );
    expect(byD.getStatus()).toBe(404);
    expect(w.db.counseling_disclosures.rows).toHaveLength(0);
  });

  it('BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated', async () => {
    const w = world();
    const first = await w.referrals.createReferral(T, referralDto());
    const replay = await w.referrals.createReferral(T, referralDto());

    // Duplicate submission with one intent_id yields one referral.
    expect(w.db.counseling_referrals.rows).toHaveLength(1);
    expect(replay).toEqual(first);
    expect(Object.keys(first).sort()).toEqual(['id', 'status', 'status_at']);

    // The same intent with other content is a conflict, never a second referral.
    const conflict = await failure(
      w.referrals.createReferral(T, referralDto({ category_code: 'academic' })),
    );
    expect(code(conflict)).toBe(ErrorCode.COUNSELING_INTENT_CONFLICT);
    expect(w.db.counseling_referrals.rows).toHaveLength(1);

    // Once a case and a professional note exist, the returned projection still
    // reveals no note, health or finance data.
    const opened = await w.open.openCase(LEAD, first.id, {
      assignee_principal_id: COUNSELLOR_C,
      intent_id: uuid(9201),
    });
    await w.notes.appendNote(C, opened.id, {
      body: NOTE_V1,
      intent_id: uuid(9202),
    } as CreateCaseNoteDto);
    const page = await w.referrals.listMine(T, { limit: 25 });
    expect(page.items).toEqual([first]);
    expectNothingConfidential(page, opened.id);

    // L's downward attendance and grades were never read, so no false-risk
    // classification can arise; the stored referral has no risk column.
    expect(w.db.attendance_records.findMany).not.toHaveBeenCalled();
    expect(w.db.grades.findMany).not.toHaveBeenCalled();
    expect(
      Object.keys(w.db.counseling_referrals.rows[0]).filter((k) =>
        /risk|score|attendance|grade|health|finance/.test(k),
      ),
    ).toEqual([]);

    // A teacher of another tenant referring L gets the non-revealing 404.
    const foreign = await failure(
      w.referrals.createReferral(
        actor(TEACHER_B, TENANT_B),
        referralDto({ intent_id: uuid(9203) }),
      ),
    );
    expect(code(foreign)).toBe(ErrorCode.COUNSELING_REFERRAL_NOT_FOUND);
    expect(w.db.counseling_referrals.rows).toHaveLength(1);
  });

  it('BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note', async () => {
    const w = world();
    const { caseId, noteId } = await caseK(w);

    // Teacher T and administrator M request note N: the same 404, no content.
    const byT = await failure(w.notes.listNotes(T, caseId, { limit: 25 }));
    const byM = await failure(w.notes.listNotes(M, caseId, { limit: 25 }));
    expect(byT.getResponse()).toEqual(CASE_404);
    expect(byM.getResponse()).toEqual(CASE_404);
    expect(JSON.stringify([byT, byM])).not.toContain(NOTE_V1);

    // C amends N: a new version linked to the original; the original is kept.
    const amended = await w.notes.appendNote(C, caseId, {
      body: NOTE_V2,
      base_version: 1,
      intent_id: uuid(9301),
    } as CreateCaseNoteDto);
    expect(amended).toMatchObject({ version: 2, prev_version_id: noteId });
    expect(w.db.counseling_case_note_versions.update).not.toHaveBeenCalled();
    expect(
      w.db.counseling_case_note_versions.updateMany,
    ).not.toHaveBeenCalled();
    const stale = await failure(
      w.notes.appendNote(C, caseId, {
        body: 'overwrite attempt',
        base_version: 1,
        intent_id: uuid(9302),
      } as CreateCaseNoteDto),
    );
    expect(code(stale)).toBe(ErrorCode.COUNSELING_VERSION_CONFLICT);

    const history = await w.notes.listNotes(C, caseId, { limit: 25 });
    expect(history.items.map((n) => [n.version, n.body])).toEqual([
      [2, NOTE_V2],
      [1, NOTE_V1],
    ]);

    // A professional whose assignment to K has ended, still holding the
    // capabilities, requests the case: the ended interval grants nothing.
    w.db.counseling_case_assignments.rows.push({
      id: 'assignment-p-ended',
      tenant_id: TENANT_A,
      organization_id: S1,
      case_id: caseId,
      professional_principal_id: UNASSIGNED_P,
      effective_from: new Date('2026-09-01T00:00:00.000Z'),
      effective_to: new Date('2026-10-01T00:00:00.000Z'),
    });
    const byP = await failure(w.summary.readSummary(P, caseId));
    const notesByP = await failure(w.notes.listNotes(P, caseId, { limit: 25 }));
    expect(byP.getResponse()).toEqual(CASE_404);
    expect(notesByP.getResponse()).toEqual(CASE_404);

    // The assigned professional sees only the minimum case data.
    const summary = await w.summary.readSummary(C, caseId);
    expect(Object.keys(summary).sort()).toEqual(['id', 'referral_id', 'state']);
    expectNothingConfidential(summary, 'no-case-id-check');

    // Every denial is audited with scope only: no note text or case id.
    const denials = w.audit.log.mock.calls.map(([fact]) => fact);
    expect(denials.length).toBeGreaterThanOrEqual(4);
    expect(JSON.stringify(denials)).not.toContain(NOTE_V1);
    expect(JSON.stringify(denials)).not.toContain(caseId);
  });

  it('BP-COUNSEL-SUPPORT-PLAN-AC-001: A support action shared with a teacher excludes confidential case', async () => {
    const w = world();
    const { caseId } = await caseK(w);
    const shareDto = {
      action: ACTION_TEXT,
      recipient_principal_id: TEACHER_T,
      consent_ref: 'CONSENT-2026-0100',
      intent_id: uuid(9401),
    } as ShareSupportActionDto;
    const liveFor = (principal: string) =>
      w.db.counseling_support_actions.rows.filter(
        (r) => r.recipient_principal_id === principal && r.revoked_at == null,
      );

    // C shares one action with T: the projection excludes all case detail.
    const shared = await w.share.share(C, caseId, shareDto);
    expect(shared).toEqual({
      id: shared.id,
      recipient_principal_id: TEACHER_T,
      state: 'SHARED',
    });
    expectNothingConfidential(shared, caseId);
    expect(JSON.stringify(shared)).not.toContain(ACTION_TEXT);
    expect(JSON.stringify(shared)).not.toContain('CONSENT');
    expect(liveFor(TEACHER_T)).toHaveLength(1);
    expect(w.db.counseling_support_actions.rows[0]).not.toHaveProperty(
      'body_encrypted',
    );

    // Run 1: consent is revoked, the share is withdrawn; the view is gone.
    await w.share.withdraw(C, caseId, shared.id);
    expect(liveFor(TEACHER_T)).toHaveLength(0);
    // ...and an authorized safety action still succeeds.
    const safety = await w.safety.record(C, caseId, {
      action_code: 'WELFARE_CHECK',
      recipient_principal_id: TEACHER_T,
      intent_id: uuid(9402),
    } as SafetyActionDto);
    expect(safety.state).toBe('RECORDED');

    // Run 2: a new share, then T stops being L's class teacher.
    await w.share.share(C, caseId, { ...shareDto, intent_id: uuid(9403) });
    expect(liveFor(TEACHER_T)).toHaveLength(1);
    w.db.student_enrollments.rows[0].class_sections = {
      class_teacher_id: 'staff-new',
    };
    const result = await w.recheck.recheckShares({
      tenantId: TENANT_A,
      organizationId: S1,
    });
    expect(result).toEqual({ examined: 1, withdrawn: 1, remaining: false });
    expect(liveFor(TEACHER_T)).toHaveLength(0);
    // A new share to T is now refused; the safety action is not suppressed.
    const refused = await failure(
      w.share.share(C, caseId, { ...shareDto, intent_id: uuid(9404) }),
    );
    expect(code(refused)).toBe(ErrorCode.COUNSELING_RECIPIENT_NOT_RELATED);
    const second = await w.safety.record(C, caseId, {
      action_code: 'ESCALATE_TO_LEAD',
      recipient_principal_id: TEACHER_NEW,
      intent_id: uuid(9405),
    } as SafetyActionDto);
    expect(second.state).toBe('RECORDED');
    expect(w.db.counseling_safety_actions.rows).toHaveLength(2);
    expect(w.db.counseling_safety_actions.updateMany).not.toHaveBeenCalled();
  });

  it('BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case', async () => {
    const w = world();
    const { caseId } = await caseK(w);

    // Emergency label, no lawful basis: refused; nothing recorded or released.
    const emergency = await failure(
      w.disclosure.requestDisclosure(C, caseId, {
        urgency: 'EMERGENCY',
        reason: 'Immediate danger reported',
        recipient: 'District welfare office',
        recipient_principal_id: RECIPIENT_R,
        fields: ['case_summary', 'notes', 'safeguarding'],
        intent_id: uuid(9501),
      } as RequestDisclosureDto),
    );
    expect(code(emergency)).toBe(ErrorCode.COUNSELING_DISCLOSURE_INCOMPLETE);
    expect(emergency.getStatus()).toBe(422);
    expect(w.db.counseling_disclosures.rows).toHaveLength(0);

    // An unlisted basis is refused too.
    const unlisted = await failure(
      w.disclosure.requestDisclosure(C, caseId, {
        reason: 'Clinic referral',
        recipient: 'District clinic',
        lawful_basis_code: 'EMERGENCY',
        fields: ['status'],
        intent_id: uuid(9502),
      } as RequestDisclosureDto),
    );
    expect(code(unlisted)).toBe(ErrorCode.COUNSELING_LAWFUL_BASIS_UNLISTED);

    // A complete request: all four elements recorded, state PENDING.
    const pending = await w.disclosure.requestDisclosure(C, caseId, {
      reason: 'Clinic referral',
      recipient: 'District clinic',
      recipient_principal_id: RECIPIENT_R,
      lawful_basis_code: 'VITAL_INTEREST',
      fields: ['status'],
      intent_id: uuid(9503),
    } as RequestDisclosureDto);
    expect(pending.state).toBe('PENDING');
    expect(w.db.counseling_disclosures.rows[0]).toMatchObject({
      reason: 'Clinic referral',
      recipient: 'District clinic',
      lawful_basis_code: 'VITAL_INTEREST',
      fields: ['status'],
      requested_by: COUNSELLOR_C,
    });

    // The requester cannot decide it (separation of duty); D rejects it.
    const sod = await failure(
      w.disclosure.decideDisclosure(C, caseId, pending.id, {
        decision: 'APPROVE',
        policy_reason_code: 'NECESSARY',
        intent_id: uuid(9504),
      }),
    );
    expect(code(sod)).toBe(ErrorCode.COUNSELING_SEPARATION_OF_DUTY_VIOLATED);
    const decided = await w.disclosure.decideDisclosure(D, caseId, pending.id, {
      decision: 'REJECT',
      policy_reason_code: 'NOT_NECESSARY',
      intent_id: uuid(9505),
    });
    expect(decided.state).toBe('REJECTED');
    expect(w.db.counseling_disclosures.rows[0]).toMatchObject({
      state: 'REJECTED',
      decided_by: AUTHORIZER_D,
      decision_reason_code: 'NOT_NECESSARY',
    });

    // The rejected disclosure leaves the case private to the recipient.
    const received = await w.disclosure.listReceived(R, { limit: 25 });
    expect(received.items).toEqual([]);
    const caseRead = await failure(w.summary.readSummary(R, caseId));
    expect(caseRead.getResponse()).toEqual(CASE_404);
    const notesRead = await failure(
      w.notes.listNotes(R, caseId, { limit: 25 }),
    );
    expect(JSON.stringify(notesRead.getResponse())).not.toContain(NOTE_V1);
  });

  it('BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it', async () => {
    const w = world();
    const { caseId } = await caseK(w);
    const hold = await w.safeguarding.placeHold(C, caseId, {
      purpose: 'SAFEGUARDING_EVIDENCE',
      retention_authority_ref: 'RET-AUTH-2026-07',
      legal_hold: true,
      intent_id: uuid(9601),
    } as PlaceHoldDto);
    expect(hold).toMatchObject({ state: 'ACTIVE', legal_hold: true });
    const heldBefore = JSON.stringify(w.db.counseling_safeguarding_holds.rows);

    // C edits ordinary note N while the hold exists: a new version, hold untouched.
    const edited = await w.notes.appendNote(C, caseId, {
      body: NOTE_V2,
      base_version: 1,
      intent_id: uuid(9602),
    } as CreateCaseNoteDto);
    expect(edited.version).toBe(2);
    expect(JSON.stringify(w.db.counseling_safeguarding_holds.rows)).toBe(
      heldBefore,
    );

    // A delete attempt has no path: the note service exposes no delete or
    // update, and no delete reached any table.
    const methods = Object.getOwnPropertyNames(
      CounselingCaseNotesService.prototype,
    ).filter((name) => name !== 'constructor');
    expect(
      methods.filter((m) => /delete|remove|update|patch/i.test(m)),
    ).toEqual([]);
    for (const t of [
      w.db.counseling_case_note_versions,
      w.db.counseling_safeguarding_holds,
    ]) {
      expect(t.delete).not.toHaveBeenCalled();
      expect(t.deleteMany).not.toHaveBeenCalled();
    }
    expect(w.db.counseling_case_note_versions.rows).toHaveLength(2);

    // Teacher T requests the held evidence: the case 404 before any hold read.
    const holdReads =
      w.db.counseling_safeguarding_holds.findMany.mock.calls.length;
    const byT = await failure(
      w.safeguarding.listHolds(T, caseId, { limit: 25 }),
    );
    expect(byT.getResponse()).toEqual(CASE_404);
    expect(w.db.counseling_safeguarding_holds.findMany.mock.calls.length).toBe(
      holdReads,
    );
    const byM = await failure(
      w.safeguarding.listHolds(M, caseId, { limit: 25 }),
    );
    expect(byM.getResponse()).toEqual(CASE_404);

    // The assigned professional sees the hold under its own purpose, no content.
    const page = await w.safeguarding.listHolds(C, caseId, { limit: 25 });
    expect(page.items).toHaveLength(1);
    expect(page.items[0].purpose).toBe('SAFEGUARDING_EVIDENCE');
    expect(JSON.stringify(page)).not.toContain(NOTE_V1);
    expect(JSON.stringify(page)).not.toContain(NOTE_V2);

    // The retention period elapses while the legal hold is active: neither
    // release nor expiry can end it, and the evidence row is unchanged.
    w.db.counseling_safeguarding_holds.rows[0].expires_at = new Date(
      '2026-06-01T00:00:00.000Z',
    );
    const release = await failure(
      w.safeguarding.releaseHold(LEAD, caseId, hold.id, {
        authority_ref: 'RETENTION-ELAPSED-2026',
      }),
    );
    expect(code(release)).toBe(ErrorCode.COUNSELING_LEGAL_HOLD_ACTIVE);
    const expiry = await failure(
      w.safeguarding.expireHold({
        tenantId: TENANT_A,
        organizationId: S1,
        caseId,
        holdId: hold.id,
      }),
    );
    expect(code(expiry)).toBe(ErrorCode.COUNSELING_LEGAL_HOLD_ACTIVE);
    expect(w.db.counseling_safeguarding_holds.rows[0]).toMatchObject({
      state: 'ACTIVE',
      legal_hold: true,
      released_at: null,
    });
    expect(
      w.db.counseling_safeguarding_holds.updateMany,
    ).not.toHaveBeenCalled();
  });
});
