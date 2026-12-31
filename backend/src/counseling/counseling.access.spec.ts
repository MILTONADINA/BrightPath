import { grantWorld } from '../auth/role-grants/named-grant-route.spec-helper';
import {
  ForbiddenException,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { UserRole } from '../auth/roles.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingCaseNotesService } from './counseling-case-notes.service';
import { CounselingCaseSummaryService } from './counseling-case-summary.service';
import { CounselingDisclosureService } from './counseling-disclosure.service';
import { CounselingReferralsService } from './counseling-referrals.service';
import {
  COUNSELING_ROLES,
  auditCounseling,
  auditWelfare,
} from './counseling.access';
import { CreateCaseNoteDto } from './dto/case-note.dto';
import {
  DecideDisclosureDto,
  RequestDisclosureDto,
} from './dto/disclosure.dto';
import { CreateReferralDto, ReferralStatusDto } from './dto/referral.dto';

const req = (over: Record<string, unknown> = {}) =>
  ({ user: { tenant_id: 't-1', sub: 'u-1' }, ...over }) as unknown as Request;

describe('counseling.access', () => {
  let audit: { log: jest.Mock };

  beforeEach(() => {
    audit = { log: jest.fn() };
  });

  it('exposes the welfare-capable role set', () => {
    expect(COUNSELING_ROLES).toEqual(
      expect.arrayContaining([
        'admin',
        'counselor',
        'principal',
        'senior_master',
      ]),
    );
  });

  it('auditCounseling logs against CounselingSession with JWT identity', () => {
    auditCounseling(audit as unknown as AuditService, req(), 'READ', 'list');
    expect(audit.log).toHaveBeenCalledWith({
      tenantId: 't-1',
      userId: 'u-1',
      action: 'READ',
      resourceType: 'CounselingSession',
      resourceId: undefined,
      changes: {
        scope: 'list',
        category: 'session',
        purpose: 'counseling.session.read',
      },
    });
  });

  it('auditWelfare logs against WelfareRecord with the resource id', () => {
    auditWelfare(
      audit as unknown as AuditService,
      req(),
      'UPDATE',
      'status',
      'w-1',
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'WelfareRecord',
        action: 'UPDATE',
        resourceId: 'w-1',
        changes: {
          scope: 'status',
          category: 'welfare',
          purpose: 'counseling.welfare.write',
        },
      }),
    );
  });

  it('refuses with 403 and logs nothing when the JWT tenant is absent', () => {
    expect(() =>
      auditCounseling(audit as never, req({ user: {} }), 'CREATE', 'create'),
    ).toThrow(ForbiddenException);
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('refuses with 401 and logs nothing when the JWT actor is absent', () => {
    expect(() =>
      auditWelfare(
        audit as never,
        req({ user: { tenant_id: 't-1' } }),
        'UPDATE',
        'status',
      ),
    ).toThrow(UnauthorizedException);
    expect(audit.log).not.toHaveBeenCalled();
  });
});

describe('counseling server primitives', () => {
  const TENANT = '10000000-0000-4000-8000-00000000d301';
  const SCHOOL = '20000000-0000-4000-8000-00000000d301';
  const CASE_ID = '60000000-0000-4000-8000-00000000d301';
  const REFERRAL_ID = '60000000-0000-4000-8000-00000000d3f1';
  const LEARNER = '50000000-0000-4000-8000-00000000d301';
  const COUNSELLOR = '30000000-0000-4000-8000-00000000d3c1';
  const TEACHER = '30000000-0000-4000-8000-00000000d3a1';
  const ADMIN = '30000000-0000-4000-8000-00000000d3a9';
  const PROFESSIONAL = '30000000-0000-4000-8000-00000000d3b1';
  const AUTHORIZER = '30000000-0000-4000-8000-00000000d3d1';
  const BASIS = 'VITAL_INTEREST';
  const ORIGINAL = 'Original professional observation';
  const AMENDED = 'Amended professional observation';

  type Row = Record<string, unknown>;
  const as = (actorId: string): CounselingActor => ({
    tenantId: TENANT,
    actorId,
  });
  const HIDDEN = {
    statusCode: 404,
    error: 'Not Found',
    code: ErrorCode.COUNSELING_CASE_NOT_FOUND,
    message: 'Counseling case not found.',
  };

  /**
   * Explicit grants for the scenario's principals. Everyone else, including
   * administrator M with the legacy ADMIN role, asks the real capability
   * source, which derives no authority from a role label.
   */
  const GRANTS: Record<string, string[]> = {
    [COUNSELLOR]: [
      'counseling.case.read',
      'counseling.note.read',
      'counseling.note.write',
      'counseling.disclose.request',
    ],
    [TEACHER]: ['counseling.referral.create'],
    [PROFESSIONAL]: ['counseling.case.read', 'counseling.note.read'],
    [AUTHORIZER]: ['counseling.disclose.authorize'],
  };
  /** Only counsellor C holds a current assignment to case K. */
  const ASSIGNED = new Set([COUNSELLOR]);

  function capabilitySource(): CounselingCapabilityService {
    const real = new CounselingCapabilityService(
      grantWorld().db as PrismaService,
    );
    return {
      has: jest.fn((tenant: string, org: string, actor: string, id: string) =>
        actor in GRANTS
          ? Promise.resolve(GRANTS[actor].includes(id))
          : real.has(tenant, org, actor, id),
      ),
      organizationsWith: jest.fn(() => Promise.resolve([])),
    } as unknown as CounselingCapabilityService;
  }

  async function hidden(run: Promise<unknown>): Promise<unknown> {
    const err = await run.then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(404);
    return (err as HttpException).getResponse();
  }

  /** Case K with its note versions and disclosures, in memory. */
  function caseWorld() {
    const stored: Row = {
      id: CASE_ID,
      organization_id: SCHOOL,
      referral_id: REFERRAL_ID,
      lifecycle_state: 'open',
      // Columns a careless projection could leak.
      intent_id: 'case-intent',
      request_digest: 'case-digest',
    };
    const pick = (select?: Record<string, boolean>) =>
      select
        ? Object.fromEntries(Object.keys(select).map((k) => [k, stored[k]]))
        : { ...stored };
    const notes: Row[] = [];
    const disclosures: Row[] = [];
    const matches = (row: Row, where: Row) =>
      Object.entries(where).every(([key, value]) =>
        value && typeof value === 'object' && 'in' in value
          ? (value as { in: unknown[] }).in.includes(row[key])
          : row[key] === value,
      );
    const byVersionDesc = (a: Row, b: Row) =>
      (b.version as number) - (a.version as number);
    const tx = {
      counseling_cases: {
        findFirst: jest.fn(({ select }: { select?: Record<string, boolean> }) =>
          Promise.resolve(pick(select)),
        ),
      },
      counseling_case_assignments: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            ASSIGNED.has(where.professional_principal_id as string)
              ? { id: 'assignment-c' }
              : null,
          ),
        ),
      },
      counseling_case_note_versions: {
        findFirst: jest.fn(({ where }: { where: Row }) => {
          if (where.intent_id !== undefined) {
            return Promise.resolve(
              notes.find((row) => row.intent_id === where.intent_id) ?? null,
            );
          }
          return Promise.resolve([...notes].sort(byVersionDesc)[0] ?? null);
        }),
        findMany: jest.fn(({ take }: { take: number }) =>
          Promise.resolve([...notes].sort(byVersionDesc).slice(0, take)),
        ),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = {
            ...data,
            id: `note-version-${notes.length + 1}`,
            created_at: new Date('2026-11-12T09:00:00.000Z'),
          };
          notes.push(row);
          return Promise.resolve(row);
        }),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      counseling_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          version: 1,
          lawful_bases: [BASIS],
          separation_of_duty_required: true,
        }),
      },
      counseling_disclosures: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            disclosures.find((row) => matches(row, where)) ?? null,
          ),
        ),
        findMany: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(disclosures.filter((row) => matches(row, where))),
        ),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = {
            id: `disclosure-${disclosures.length + 1}`,
            state: 'PENDING',
            decision_intent_id: null,
            decision_digest: null,
            decided_at: null,
            created_at: new Date('2026-11-12T10:00:00.000Z'),
            ...data,
          };
          disclosures.push(row);
          return Promise.resolve(row);
        }),
        updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
          const hit = disclosures.filter((row) => matches(row, where));
          hit.forEach((row) => Object.assign(row, data));
          return Promise.resolve({ count: hit.length });
        }),
      },
    };
    const prisma = { ...tx, $transaction: jest.fn((cb) => cb(tx)) };
    const audit = {
      log: jest.fn(),
      logAwait: jest.fn().mockResolvedValue(undefined),
    };
    const capability = capabilitySource();
    const encryption = {
      encrypt: jest.fn((plain: string) => `enc:${plain}`),
      decrypt: jest.fn((cipher: string) => cipher.replace(/^enc:/, '')),
    };
    const auditService = audit as unknown as AuditService;
    return {
      tx,
      notes,
      disclosures,
      audit,
      noteService: new CounselingCaseNotesService(
        prisma as never,
        encryption as never,
        auditService,
        capability,
      ),
      summaryService: new CounselingCaseSummaryService(
        prisma as unknown as PrismaService,
        auditService,
        capability,
      ),
      disclosureService: new CounselingDisclosureService(
        prisma as unknown as PrismaService,
        auditService,
        capability,
      ),
    };
  }

  /**
   * The referral table, behind a recorder of every table the service touches,
   * so a read of grades, attendance, health or finance would be visible.
   */
  function referralWorld() {
    const rows: Row[] = [];
    const touched = new Set<string>();
    const tables: Record<string, unknown> = {
      students: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: SCHOOL }),
      },
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-t' }) },
      student_enrollments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'enrolment-1' }),
      },
      counseling_referrals: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            rows.find((row) => row.intent_id === where.intent_id) ?? null,
          ),
        ),
        findMany: jest.fn(() => Promise.resolve([...rows])),
        create: jest.fn(({ data }: { data: Row }) => {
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
    const db: Record<string, unknown> = new Proxy(tables, {
      get(target, prop) {
        if (prop === '$transaction') {
          return (cb: (tx: unknown) => unknown) => cb(db);
        }
        if (typeof prop === 'string' && prop !== 'then') touched.add(prop);
        return target[prop as string];
      },
    });
    const audit = {
      log: jest.fn(),
      logAwait: jest.fn().mockResolvedValue(undefined),
    };
    const service = new CounselingReferralsService(
      db as unknown as PrismaService,
      audit as unknown as AuditService,
      capabilitySource(),
    );
    return { service, rows, touched };
  }

  const STATUS_ONLY_FORBIDDEN = [
    'notes',
    'body',
    'risk',
    'risk_label',
    'risk_score',
    'grades',
    'attendance',
    'health',
    'finance',
    'reason_short',
    'category_code',
    'learner_id',
    'case_id',
    'intent_id',
    'request_digest',
  ];
  function expectStatusOnly(projection: ReferralStatusDto): void {
    expect(Object.keys(projection).sort()).toEqual([
      'id',
      'status',
      'status_at',
    ]);
    for (const field of STATUS_ONLY_FORBIDDEN) {
      expect(projection).not.toHaveProperty(field);
    }
    expect(JSON.stringify(projection)).not.toContain(LEARNER);
    expect(JSON.stringify(projection)).not.toContain('withdrawn in class');
  }

  const disclosureRequest = (
    over: Partial<RequestDisclosureDto> = {},
  ): RequestDisclosureDto =>
    ({
      reason: 'Immediate safety concern',
      recipient: 'District child protection officer',
      lawful_basis_code: BASIS,
      fields: ['status'],
      urgency: 'EMERGENCY',
      intent_id: '90000000-0000-4000-8000-00000000d301',
      ...over,
    }) as RequestDisclosureDto;

  it('BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note', async () => {
    const w = caseWorld();
    // Administrator M holds the legacy ADMIN label the old routes admitted.
    expect(COUNSELING_ROLES).toContain(UserRole.ADMIN);

    const noteN = await w.noteService.appendNote(as(COUNSELLOR), CASE_ID, {
      body: ORIGINAL,
      intent_id: '70000000-0000-4000-8000-00000000d301',
    } as CreateCaseNoteDto);
    expect(noteN).toMatchObject({ version: 1, prev_version_id: null });

    // Teacher T and administrator M each request note N and the case.
    for (const reader of [TEACHER, ADMIN]) {
      const refused = await hidden(
        w.noteService.listNotes(as(reader), CASE_ID, { limit: 25 }),
      );
      expect(refused).toEqual(HIDDEN);
      expect(JSON.stringify(refused)).not.toContain(CASE_ID);
      expect(
        await hidden(w.summaryService.readSummary(as(reader), CASE_ID)),
      ).toEqual(HIDDEN);
    }
    expect(w.tx.counseling_case_note_versions.findMany).not.toHaveBeenCalled();
    const denials = JSON.stringify(w.audit.log.mock.calls);
    expect(denials).toContain('case_denied');
    expect(denials).not.toContain(CASE_ID);
    expect(denials).not.toContain(ORIGINAL);

    // Counsellor C appends an amendment to N: the original version survives.
    const amended = await w.noteService.appendNote(as(COUNSELLOR), CASE_ID, {
      body: AMENDED,
      base_version: 1,
      intent_id: '70000000-0000-4000-8000-00000000d302',
    } as CreateCaseNoteDto);
    expect(amended).toMatchObject({ version: 2, prev_version_id: noteN.id });
    expect(w.tx.counseling_case_note_versions.update).not.toHaveBeenCalled();
    expect(
      w.tx.counseling_case_note_versions.updateMany,
    ).not.toHaveBeenCalled();
    expect(w.tx.counseling_case_note_versions.delete).not.toHaveBeenCalled();
    expect(
      w.tx.counseling_case_note_versions.deleteMany,
    ).not.toHaveBeenCalled();
    const page = await w.noteService.listNotes(as(COUNSELLOR), CASE_ID, {
      limit: 25,
    });
    expect(page.items.map((item) => [item.version, item.body])).toEqual([
      [2, AMENDED],
      [1, ORIGINAL],
    ]);
    expect(page.items[1].id).toBe(noteN.id);

    // An unassigned professional holding the read capabilities is refused.
    expect(
      await hidden(w.summaryService.readSummary(as(PROFESSIONAL), CASE_ID)),
    ).toEqual(HIDDEN);
    expect(
      await hidden(
        w.noteService.listNotes(as(PROFESSIONAL), CASE_ID, { limit: 25 }),
      ),
    ).toEqual(HIDDEN);

    // The assigned professional sees only the minimum case data.
    expect(await w.summaryService.readSummary(as(COUNSELLOR), CASE_ID)).toEqual(
      { id: CASE_ID, referral_id: REFERRAL_ID, state: 'open' },
    );
  });

  it('BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status', async () => {
    const r = referralWorld();
    const created = await r.service.createReferral(as(TEACHER), {
      learner_id: LEARNER,
      category_code: 'wellbeing',
      reason_short: 'Seems withdrawn in class',
      intent_id: '70000000-0000-4000-8000-00000000d3f1',
    } as CreateReferralDto);
    expectStatusOnly(created);
    expect(created.status).toBe('submitted');
    const mine = await r.service.listMine(as(TEACHER), { limit: 25 });
    expect(mine.items).toHaveLength(1);
    mine.items.forEach(expectStatusOnly);
    // No risk can be inferred: only the learner link, the class relationship
    // and the referral partition are read; no grade, attendance, health or
    // finance table is touched.
    expect([...r.touched].sort()).toEqual([
      'counseling_referrals',
      'staff',
      'student_enrollments',
      'students',
    ]);

    // Teacher T requests case K's notes and its summary (the only case view,
    // which carries no risk indicator): one non-revealing 404 for both.
    const w = caseWorld();
    expect(
      await hidden(
        w.noteService.listNotes(as(TEACHER), CASE_ID, { limit: 25 }),
      ),
    ).toEqual(HIDDEN);
    expect(
      await hidden(w.summaryService.readSummary(as(TEACHER), CASE_ID)),
    ).toEqual(HIDDEN);

    // An emergency disclosure by the referrer, without the disclosure purpose,
    // is refused before any policy read or disclosure row.
    expect(
      await hidden(
        w.disclosureService.requestDisclosure(
          as(TEACHER),
          CASE_ID,
          disclosureRequest({ lawful_basis_code: undefined }),
        ),
      ),
    ).toEqual(HIDDEN);
    expect(w.tx.counseling_policy_versions.findFirst).not.toHaveBeenCalled();
    expect(w.tx.counseling_disclosures.create).not.toHaveBeenCalled();

    // Even with the request purpose, the emergency label is no lawful basis.
    const incomplete = await w.disclosureService
      .requestDisclosure(
        as(COUNSELLOR),
        CASE_ID,
        disclosureRequest({ lawful_basis_code: undefined }),
      )
      .catch((e: unknown) => e);
    expect(incomplete).toBeInstanceOf(DomainException);
    expect((incomplete as DomainException).code).toBe(
      ErrorCode.COUNSELING_DISCLOSURE_INCOMPLETE,
    );
    expect(w.disclosures).toHaveLength(0);

    // A complete emergency request only stays PENDING: releasing it needs the
    // separately authorized purpose, which the requester does not hold.
    const pending = await w.disclosureService.requestDisclosure(
      as(COUNSELLOR),
      CASE_ID,
      disclosureRequest(),
    );
    expect(pending).toEqual({ id: 'disclosure-1', state: 'PENDING' });
    const approve = {
      decision: 'APPROVE',
      policy_reason_code: 'VITAL_INTEREST_MET',
      intent_id: '90000000-0000-4000-8000-00000000d302',
    } as DecideDisclosureDto;
    expect(
      await hidden(
        w.disclosureService.decideDisclosure(
          as(COUNSELLOR),
          CASE_ID,
          pending.id,
          approve,
        ),
      ),
    ).toEqual(HIDDEN);
    expect(w.disclosures[0].state).toBe('PENDING');
    const decided = await w.disclosureService.decideDisclosure(
      as(AUTHORIZER),
      CASE_ID,
      pending.id,
      approve,
    );
    expect(decided.state).toBe('APPROVED');
    expect(w.disclosures[0]).toMatchObject({
      requested_by: COUNSELLOR,
      decided_by: AUTHORIZER,
    });
  });
});
