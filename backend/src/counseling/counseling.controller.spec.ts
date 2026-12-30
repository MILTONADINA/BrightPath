import { grantWorld } from '../auth/role-grants/named-grant-route.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ArgumentMetadata,
  ForbiddenException,
  HttpException,
} from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { UserRole } from '../auth/roles.decorator';
import { CounselingController } from './counseling.controller';
import { CounselingSessionsService } from './counseling-sessions.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingCapabilityGuard } from './counseling-capability.guard';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingCaseNotesController } from './counseling-case-notes.controller';
import { CounselingCaseNotesService } from './counseling-case-notes.service';
import { CounselingCaseSummaryController } from './counseling-case-summary.controller';
import { CounselingCaseSummaryService } from './counseling-case-summary.service';
import { CounselingDisclosureService } from './counseling-disclosure.service';
import { CounselingDisclosuresReceivedController } from './counseling-disclosures-received.controller';
import { CounselingDisclosuresController } from './counseling-disclosures.controller';
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';
import { expireSafeguardingHold } from './counseling-safeguarding-expiry.helper';
import { CounselingSafeguardingController } from './counseling-safeguarding.controller';
import { CounselingSafeguardingService } from './counseling-safeguarding.service';
import { COUNSELING_ROLES } from './counseling.access';
import { CaseNotePageQueryDto, CreateCaseNoteDto } from './dto/case-note.dto';
import {
  DecideDisclosureDto,
  ReceivedDisclosureQueryDto,
  RequestDisclosureDto,
} from './dto/disclosure.dto';
import {
  HoldPageQueryDto,
  PlaceHoldDto,
  ReleaseHoldDto,
} from './dto/safeguarding.dto';

const SCHOOL_A = { tenantWide: false, organizationIds: ['school-a'] };
const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { tenant_id: 't-1', sub: 'u-1' },
    organizationScope: SCHOOL_A,
    ...over,
  }) as unknown as RoleScopedRequest;

describe('CounselingController', () => {
  let controller: CounselingController;
  let service: jest.Mocked<CounselingSessionsService>;
  let audit: { log: jest.Mock };
  let access: {
    ownCounselor: jest.Mock;
    requireOwnSession: jest.Mock;
    requireWelfareInScope: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      create: jest.fn().mockResolvedValue({ id: 's-1' }),
      findAll: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({ id: 's-1' }),
    } as unknown as jest.Mocked<CounselingSessionsService>;
    access = {
      ownCounselor: jest.fn().mockResolvedValue('staff-1'),
      requireOwnSession: jest.fn().mockResolvedValue(undefined),
      requireWelfareInScope: jest.fn().mockResolvedValue(undefined),
    };
    audit = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CounselingController],
      providers: [
        { provide: CounselingSessionsService, useValue: service },
        { provide: AuditService, useValue: audit },
        { provide: CounselingLegacyAccessService, useValue: access },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CounselingCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CounselingController);
  });

  afterEach(() => jest.clearAllMocks());

  it('create delegates with the caller tenant + audits', async () => {
    await controller.create({ student_id: 'stu-1' }, req());
    expect(access.ownCounselor).toHaveBeenCalledWith('t-1', 'u-1', undefined);
    expect(service.create).toHaveBeenCalledWith('t-1', SCHOOL_A, {
      student_id: 'stu-1',
      counselor_id: 'staff-1',
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        changes: {
          scope: 'create',
          category: 'session',
          purpose: 'counseling.session.write',
        },
      }),
    );
  });

  it('create throws Forbidden without tenant context', () => {
    expect(() =>
      controller.create({ student_id: 'stu-1' }, req({ user: {} })),
    ).toThrow(ForbiddenException);
  });

  it('findAll forwards every filter and audits the read', async () => {
    await controller.findAll(req(), {
      studentId: 'stu-1',
      counselorId: 'c-1',
      sessionType: 'academic',
      status: 'scheduled',
      startDate: '2026-06-01',
      endDate: '2026-06-30',
      limit: 25,
    });
    expect(access.ownCounselor).toHaveBeenCalledWith('t-1', 'u-1', 'c-1');
    expect(service.findAll).toHaveBeenCalledWith('t-1', SCHOOL_A, {
      studentId: 'stu-1',
      counselorId: 'staff-1',
      sessionType: 'academic',
      status: 'scheduled',
      startDate: '2026-06-01',
      endDate: '2026-06-30',
      limit: 25,
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'READ',
        changes: {
          scope: 'list',
          category: 'session',
          purpose: 'counseling.session.read',
        },
      }),
    );
  });

  it('findAll throws Forbidden without tenant context', () => {
    expect(() => controller.findAll(req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });

  it('update delegates + audits with the resource id', async () => {
    await controller.update('s-1', { notes: 'Updated W008' }, req());
    expect(access.requireOwnSession).toHaveBeenCalledWith(
      't-1',
      SCHOOL_A,
      'u-1',
      's-1',
    );
    expect(service.update).toHaveBeenCalledWith('t-1', 's-1', {
      notes: 'Updated W008',
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'UPDATE', resourceId: 's-1' }),
    );
  });

  it('update throws Forbidden without tenant context', () => {
    expect(() => controller.update('s-1', {}, req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });
});

describe('counseling joined journey', () => {
  const TENANT = '10000000-0000-4000-8000-00000000d401';
  const SCHOOL = '20000000-0000-4000-8000-00000000d401';
  const CASE_K = '60000000-0000-4000-8000-00000000d401';
  const REFERRAL_K = '60000000-0000-4000-8000-00000000d4f1';
  const COUNSELLOR_C = '30000000-0000-4000-8000-00000000d4c1';
  const TEACHER_T = '30000000-0000-4000-8000-00000000d4a1';
  const ADMIN_M = '30000000-0000-4000-8000-00000000d4a9';
  const PROFESSIONAL_P = '30000000-0000-4000-8000-00000000d4b1';
  const AUTHORIZER_D = '30000000-0000-4000-8000-00000000d4d1';
  const RECIPIENT_R = '30000000-0000-4000-8000-00000000d4e1';
  const LEAD = '30000000-0000-4000-8000-00000000d4e2';
  const BASIS = 'vital_interest';
  const ORIGINAL = 'Original professional observation';
  const AMENDED = 'Amended professional observation';

  type Row = Record<string, unknown>;
  const asReq = (actorId: string) =>
    ({
      user: { tenant_id: TENANT, sub: actorId },
    }) as unknown as RoleScopedRequest;
  const HIDDEN = {
    statusCode: 404,
    error: 'Not Found',
    code: ErrorCode.COUNSELING_CASE_NOT_FOUND,
    message: 'Counseling case not found.',
  };

  /** The global request pipe, so each body and query is what a route would receive. */
  const pipe = new BrightPathValidationPipe();
  function viaPipe<T>(
    metatype: new () => T,
    value: Row,
    type: ArgumentMetadata['type'] = 'body',
  ): Promise<T> {
    return pipe.transform(value, { type, metatype }) as Promise<T>;
  }

  /**
   * Grants for the scenario's principals. Anyone else, including administrator
   * M with the legacy ADMIN role, asks the real capability source.
   */
  const GRANTS: Record<string, string[]> = {
    [COUNSELLOR_C]: [
      'counseling.case.read',
      'counseling.note.read',
      'counseling.note.write',
      'counseling.disclose.request',
      'counseling.safeguarding.hold',
      'counseling.safeguarding.read',
    ],
    [TEACHER_T]: ['counseling.referral.create'],
    [PROFESSIONAL_P]: ['counseling.case.read', 'counseling.note.read'],
    [AUTHORIZER_D]: ['counseling.disclose.authorize'],
    [RECIPIENT_R]: ['counseling.disclose.receive'],
    [LEAD]: ['counseling.safeguarding.release'],
  };

  /** Case K behind the counseling routes, each wired to its real service. */
  function journey() {
    const stored: Row = {
      id: CASE_K,
      organization_id: SCHOOL,
      referral_id: REFERRAL_K,
      lifecycle_state: 'open',
      intent_id: 'case-intent',
      request_digest: 'case-digest',
    };
    const pick = (select?: Record<string, boolean>) =>
      select
        ? Object.fromEntries(Object.keys(select).map((k) => [k, stored[k]]))
        : { ...stored };
    const notes: Row[] = [];
    const disclosures: Row[] = [];
    const holds: Row[] = [];
    const matches = (row: Row, where: Row) =>
      Object.entries(where).every(([key, value]) => {
        if (
          value instanceof Date ||
          value === null ||
          typeof value !== 'object'
        )
          return row[key] === value;
        if ('in' in value) return (value.in as unknown[]).includes(row[key]);
        if ('lte' in value) {
          const at = row[key] as Date | null;
          return at !== null && at.getTime() <= (value.lte as Date).getTime();
        }
        return false;
      });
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
            where.professional_principal_id === COUNSELLOR_C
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
          version: 2,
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
      counseling_safeguarding_holds: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(holds.find((row) => matches(row, where)) ?? null),
        ),
        findMany: jest.fn(() => Promise.resolve([...holds])),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = {
            id: `hold-${holds.length + 1}`,
            state: 'ACTIVE',
            placed_at: new Date('2026-11-12T08:30:00.000Z'),
            released_at: null,
            expires_at: null,
            ...data,
          };
          holds.push(row);
          return Promise.resolve(row);
        }),
        updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
          const hit = holds.filter((row) => matches(row, where));
          hit.forEach((row) => Object.assign(row, data));
          return Promise.resolve({ count: hit.length });
        }),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
    };
    const prisma = { ...tx, $transaction: jest.fn((cb) => cb(tx)) };
    const audit = {
      log: jest.fn(),
      logAwait: jest.fn().mockResolvedValue(undefined),
    };
    const real = new CounselingCapabilityService(
      grantWorld().db as PrismaService,
    );
    const capability = {
      has: jest.fn((tenant: string, org: string, actor: string, id: string) =>
        actor in GRANTS
          ? Promise.resolve(GRANTS[actor].includes(id))
          : real.has(tenant, org, actor, id),
      ),
      organizationsWith: jest.fn((_tenant: string, actor: string, id: string) =>
        Promise.resolve((GRANTS[actor] ?? []).includes(id) ? [SCHOOL] : []),
      ),
    } as unknown as CounselingCapabilityService;
    const encryption = {
      encrypt: jest.fn((plain: string) => `enc:${plain}`),
      decrypt: jest.fn((cipher: string) => cipher.replace(/^enc:/, '')),
    };
    const auditService = audit as unknown as AuditService;
    const disclosureService = new CounselingDisclosureService(
      prisma as unknown as PrismaService,
      auditService,
      capability,
    );
    return {
      tx,
      notes,
      disclosures,
      holds,
      audit,
      prisma: prisma as unknown as PrismaService,
      auditService,
      notesRoute: new CounselingCaseNotesController(
        new CounselingCaseNotesService(
          prisma as never,
          encryption as never,
          auditService,
          capability,
        ),
      ),
      summaryRoute: new CounselingCaseSummaryController(
        new CounselingCaseSummaryService(
          prisma as unknown as PrismaService,
          auditService,
          capability,
        ),
      ),
      disclosuresRoute: new CounselingDisclosuresController(disclosureService),
      receivedRoute: new CounselingDisclosuresReceivedController(
        disclosureService,
      ),
      holdsRoute: new CounselingSafeguardingController(
        new CounselingSafeguardingService(
          prisma as never,
          auditService,
          capability,
        ),
      ),
    };
  }

  async function refusal(run: Promise<unknown>): Promise<HttpException> {
    const err = await run.then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(HttpException);
    return err as HttpException;
  }
  async function hidden(run: Promise<unknown>): Promise<unknown> {
    const err = await refusal(run);
    expect(err.getStatus()).toBe(404);
    return err.getResponse();
  }

  it('BP-COUNSEL-CASE-NOTE-AC-001: Referrers and ordinary administrators cannot read the note', async () => {
    const j = journey();
    expect(COUNSELING_ROLES).toContain(UserRole.ADMIN);
    const page = await viaPipe(CaseNotePageQueryDto, { limit: '25' }, 'query');

    const noteN = await j.notesRoute.appendNote(
      CASE_K,
      await viaPipe(CreateCaseNoteDto, {
        body: ORIGINAL,
        intent_id: '70000000-0000-4000-8000-00000000d401',
      }),
      asReq(COUNSELLOR_C),
    );
    expect(noteN).toMatchObject({ version: 1, prev_version_id: null });

    // Teacher T and administrator M (legacy ADMIN role) each request note N.
    for (const reader of [TEACHER_T, ADMIN_M]) {
      const refused = await hidden(
        j.notesRoute.listNotes(CASE_K, page, asReq(reader)),
      );
      expect(refused).toEqual(HIDDEN);
      expect(JSON.stringify(refused)).not.toContain(ORIGINAL);
      expect(
        await hidden(j.summaryRoute.readSummary(CASE_K, asReq(reader))),
      ).toEqual(HIDDEN);
    }
    expect(j.tx.counseling_case_note_versions.findMany).not.toHaveBeenCalled();

    // Counsellor C appends an amendment to N through the same route.
    const amended = await j.notesRoute.appendNote(
      CASE_K,
      await viaPipe(CreateCaseNoteDto, {
        body: AMENDED,
        base_version: 1,
        intent_id: '70000000-0000-4000-8000-00000000d402',
      }),
      asReq(COUNSELLOR_C),
    );
    expect(amended).toMatchObject({ version: 2, prev_version_id: noteN.id });
    for (const write of ['update', 'updateMany', 'delete', 'deleteMany']) {
      expect(
        j.tx.counseling_case_note_versions[
          write as 'update' | 'updateMany' | 'delete' | 'deleteMany'
        ],
      ).not.toHaveBeenCalled();
    }
    const history = await j.notesRoute.listNotes(
      CASE_K,
      page,
      asReq(COUNSELLOR_C),
    );
    expect(history.items.map((item) => [item.version, item.body])).toEqual([
      [2, AMENDED],
      [1, ORIGINAL],
    ]);

    // An unassigned professional requests the case and its notes: refused.
    expect(
      await hidden(j.summaryRoute.readSummary(CASE_K, asReq(PROFESSIONAL_P))),
    ).toEqual(HIDDEN);
    expect(
      await hidden(j.notesRoute.listNotes(CASE_K, page, asReq(PROFESSIONAL_P))),
    ).toEqual(HIDDEN);

    // The assigned professional sees only the minimum case data.
    expect(
      await j.summaryRoute.readSummary(CASE_K, asReq(COUNSELLOR_C)),
    ).toEqual({ id: CASE_K, referral_id: REFERRAL_K, state: 'open' });
  });

  it('BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case', async () => {
    const j = journey();
    const received = await viaPipe(
      ReceivedDisclosureQueryDto,
      { limit: '25' },
      'query',
    );
    const before = await j.receivedRoute.listReceived(
      received,
      asReq(RECIPIENT_R),
    );

    // A disclosure labelled emergency with no lawful basis passes transport
    // validation and is refused by the service as incomplete (422).
    const emergency = await viaPipe(RequestDisclosureDto, {
      reason: 'Immediate safety concern',
      recipient: 'District child protection officer',
      recipient_principal_id: RECIPIENT_R,
      fields: ['complete_case'],
      urgency: 'EMERGENCY',
      intent_id: '90000000-0000-4000-8000-00000000d401',
    });
    const incomplete = await refusal(
      j.disclosuresRoute.requestDisclosure(
        CASE_K,
        emergency,
        asReq(COUNSELLOR_C),
      ),
    );
    expect(incomplete).toBeInstanceOf(DomainException);
    expect(incomplete.getStatus()).toBe(422);
    expect((incomplete as DomainException).code).toBe(
      ErrorCode.COUNSELING_DISCLOSURE_INCOMPLETE,
    );
    expect(j.disclosures).toHaveLength(0);

    // A second request with reason, recipient, basis and exact fields.
    const complete = await viaPipe(RequestDisclosureDto, {
      reason: 'Learner safety concern raised by the district nurse',
      recipient: 'District child protection officer',
      recipient_principal_id: RECIPIENT_R,
      lawful_basis_code: BASIS,
      fields: ['status', 'support_plan_summary'],
      urgency: 'EMERGENCY',
      intent_id: '90000000-0000-4000-8000-00000000d402',
    });
    const requested = await j.disclosuresRoute.requestDisclosure(
      CASE_K,
      complete,
      asReq(COUNSELLOR_C),
    );
    expect(requested).toEqual({ id: 'disclosure-1', state: 'PENDING' });
    expect(j.disclosures[0]).toMatchObject({
      reason: 'Learner safety concern raised by the district nurse',
      recipient: 'District child protection officer',
      lawful_basis_code: BASIS,
      fields: ['status', 'support_plan_summary'],
      requested_by: COUNSELLOR_C,
    });

    // The authorizer rejects it.
    const decided = await j.disclosuresRoute.decideDisclosure(
      CASE_K,
      requested.id,
      await viaPipe(DecideDisclosureDto, {
        decision: 'REJECT',
        policy_reason_code: 'minimum_not_met',
        intent_id: '90000000-0000-4000-8000-00000000d403',
      }),
      asReq(AUTHORIZER_D),
    );
    expect(decided.state).toBe('REJECTED');
    expect(j.disclosures[0]).toMatchObject({
      state: 'REJECTED',
      decided_by: AUTHORIZER_D,
      decision_reason_code: 'minimum_not_met',
    });

    // The rejected disclosure leaves the case private to the recipient.
    const after = await j.receivedRoute.listReceived(
      received,
      asReq(RECIPIENT_R),
    );
    expect(after).toEqual(before);
    expect(after.items).toHaveLength(0);
  });

  it('BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it', async () => {
    const j = journey();
    const noteN = await j.notesRoute.appendNote(
      CASE_K,
      await viaPipe(CreateCaseNoteDto, {
        body: 'ordinary note N',
        intent_id: '70000000-0000-4000-8000-00000000d411',
      }),
      asReq(COUNSELLOR_C),
    );
    const placed = await j.holdsRoute.placeHold(
      CASE_K,
      await viaPipe(PlaceHoldDto, {
        purpose: 'safeguarding_evidence',
        retention_authority_ref: 'RET-AUTH-2026-11',
        legal_hold: true,
        intent_id: '90000000-0000-4000-8000-00000000d411',
      }),
      asReq(COUNSELLOR_C),
    );
    expect(placed).toMatchObject({ state: 'ACTIVE', legal_hold: true });
    const heldBefore = JSON.stringify(j.holds);

    // Counsellor C edits note N while the hold exists: append only.
    const edited = await j.notesRoute.appendNote(
      CASE_K,
      await viaPipe(CreateCaseNoteDto, {
        body: 'ordinary note N, corrected',
        base_version: 1,
        intent_id: '70000000-0000-4000-8000-00000000d412',
      }),
      asReq(COUNSELLOR_C),
    );
    expect(edited).toMatchObject({ version: 2, prev_version_id: noteN.id });
    expect(j.notes[0].body_encrypted).toBe('enc:ordinary note N');
    expect(JSON.stringify(j.holds)).toBe(heldBefore);
    expect(j.tx.counseling_case_note_versions.delete).not.toHaveBeenCalled();
    expect(
      j.tx.counseling_case_note_versions.deleteMany,
    ).not.toHaveBeenCalled();
    expect(j.tx.counseling_safeguarding_holds.delete).not.toHaveBeenCalled();
    expect(
      j.tx.counseling_safeguarding_holds.deleteMany,
    ).not.toHaveBeenCalled();
    // The delete attempt reaches no handler: the note route has none.
    expect(
      Object.getOwnPropertyNames(
        CounselingCaseNotesController.prototype,
      ).sort(),
    ).toEqual(['appendNote', 'constructor', 'listNotes']);

    // Teacher T requests the held evidence: the case 404, no hold row read.
    const holdPage = await viaPipe(HoldPageQueryDto, { limit: '25' }, 'query');
    const exposed = await hidden(
      j.holdsRoute.listHolds(CASE_K, holdPage, asReq(TEACHER_T)),
    );
    expect(exposed).toEqual(HIDDEN);
    expect(JSON.stringify(exposed)).not.toContain('RET-AUTH-2026-11');
    expect(j.tx.counseling_safeguarding_holds.findMany).not.toHaveBeenCalled();
    const visible = await j.holdsRoute.listHolds(
      CASE_K,
      holdPage,
      asReq(COUNSELLOR_C),
    );
    expect(visible.items).toHaveLength(1);
    expect(JSON.stringify(visible)).not.toContain('ordinary note N');

    // The retention period elapses while the legal hold is active.
    j.holds[0].expires_at = new Date('2026-11-01T00:00:00.000Z');
    const release = await refusal(
      j.holdsRoute.releaseHold(
        CASE_K,
        placed.id,
        await viaPipe(ReleaseHoldDto, { authority_ref: 'RETENTION-ELAPSED' }),
        asReq(LEAD),
      ),
    );
    expect(release.getStatus()).toBe(409);
    expect((release as DomainException).code).toBe(
      ErrorCode.COUNSELING_LEGAL_HOLD_ACTIVE,
    );
    const expiry = await refusal(
      expireSafeguardingHold(
        { prisma: j.prisma, audit: j.auditService },
        {
          tenantId: TENANT,
          organizationId: SCHOOL,
          caseId: CASE_K,
          holdId: placed.id,
        },
        {
          tenantId: TENANT,
          organizationId: SCHOOL,
          policyVersionId: '80000000-0000-4000-8000-00000000d401',
        },
        new Date('2026-11-12T12:00:00.000Z'),
      ),
    );
    expect((expiry as DomainException).code).toBe(
      ErrorCode.COUNSELING_LEGAL_HOLD_ACTIVE,
    );
    expect(j.holds[0].state).toBe('ACTIVE');
    expect(
      j.tx.counseling_safeguarding_holds.updateMany,
    ).not.toHaveBeenCalled();
  });
});
