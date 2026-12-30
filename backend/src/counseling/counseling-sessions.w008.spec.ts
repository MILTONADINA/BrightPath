import { HttpException, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingCaseNotesController } from './counseling-case-notes.controller';
import { CounselingCaseNotesService } from './counseling-case-notes.service';
import { expireSafeguardingHold } from './counseling-safeguarding-expiry.helper';
import { CounselingSafeguardingService } from './counseling-safeguarding.service';
import { CounselingSessionsService } from './counseling-sessions.service';
import { CreateCaseNoteDto } from './dto/case-note.dto';
import { PlaceHoldDto } from './dto/safeguarding.dto';
import { CounselingUpdateSessionDto } from './dto/update-counseling-session.dto';

const tenantId = 'tenant-counseling-W008';
const tenantWide = { tenantWide: true, organizationIds: [] };

function sessionRow(id = 'session-counseling-W008') {
  return {
    id,
    tenant_id: tenantId,
    student_id: 'student-counseling-W008',
    counselor_id: null,
    session_type: 'academic',
    session_date: new Date('2026-08-16T00:00:00.000Z'),
    session_time: new Date('1970-01-01T01:30:00.000Z'),
    duration_minutes: 45,
    reason: 'Tagged counseling reason W008',
    notes: null,
    recommendations: null,
    follow_up_required: false,
    follow_up_date: null,
    status: 'scheduled',
    parent_notified: false,
    confidential: true,
    created_at: new Date('2026-08-01T00:00:00.000Z'),
    updated_at: new Date('2026-08-01T00:00:00.000Z'),
  };
}

describe('CounselingSessionsService W008 regressions', () => {
  const prisma: any = {
    counseling_sessions: {
      create: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    students: { findFirst: jest.fn(), findMany: jest.fn() },
    staff: { findFirst: jest.fn() },
    tenants: { findUnique: jest.fn() },
  };
  const service = new CounselingSessionsService(prisma);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.students.findFirst.mockResolvedValue({
      id: 'student-counseling-W008',
    });
    prisma.students.findMany.mockResolvedValue([
      {
        id: 'student-counseling-W008',
        first_name: 'Timezone',
        last_name: 'Boundary-W008',
        admission_number: 'ADM-W008',
      },
    ]);
    prisma.counseling_sessions.create.mockResolvedValue(sessionRow());
    prisma.counseling_sessions.update.mockResolvedValue(sessionRow());
    prisma.counseling_sessions.findFirst.mockResolvedValue({
      id: 'session-counseling-W008',
    });
    prisma.counseling_sessions.count.mockResolvedValue(1);
    prisma.counseling_sessions.findMany.mockResolvedValue([sessionRow()]);
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
  });

  it.each([
    ['Atlantic/Cape_Verde', '2026-08-16T00:30:00.000Z', '2026-08-15', '23:30'],
    ['Africa/Nairobi', '2026-08-15T22:30:00.000Z', '2026-08-16', '01:30'],
    ['Indian/Mauritius', '2026-08-15T21:30:00.000Z', '2026-08-16', '01:30'],
  ])(
    'stores %s full-ISO scheduling in the tenant wall-clock day',
    async (timezone, instant, expectedDate, expectedTime) => {
      prisma.tenants.findUnique.mockResolvedValueOnce({ timezone });

      await service.create(tenantId, tenantWide, {
        student_id: 'student-counseling-W008',
        date: instant,
      });

      const data = prisma.counseling_sessions.create.mock.calls[0][0].data;
      expect(data.session_date.toISOString().slice(0, 10)).toBe(expectedDate);
      expect(data.session_time.toISOString().slice(11, 16)).toBe(expectedTime);
    },
  );

  it('PATCHing the full datetime updates both day and wall-clock time', async () => {
    await service.update(tenantId, 'session-counseling-W008', {
      date: '2026-08-16T22:45:00.000Z',
    });

    const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
    expect(data.session_date.toISOString()).toBe('2026-08-17T00:00:00.000Z');
    expect(data.session_time.toISOString()).toBe('1970-01-01T01:45:00.000Z');
  });

  it('lets an explicit local session_time override the datetime alias', async () => {
    await service.update(tenantId, 'session-counseling-W008', {
      date: '2026-08-16T22:45:00.000Z',
      session_time: '09:05',
    });

    const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
    expect(data.session_date.toISOString()).toBe('2026-08-17T00:00:00.000Z');
    expect(data.session_time.toISOString()).toBe('1970-01-01T09:05:00.000Z');
  });

  it('does not let a generic update write lifecycle status', async () => {
    await service.update(tenantId, 'session-counseling-W008', {
      status: 'scheduled',
      notes: 'Legitimate editable field W008',
    } as unknown as CounselingUpdateSessionDto);

    const data = prisma.counseling_sessions.update.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('status');
    expect(data.notes).toBe('Legitimate editable field W008');
  });

  it('rejects lifecycle status in the validated generic PATCH schema', async () => {
    const dto = plainToInstance(CounselingUpdateSessionDto, {
      status: 'scheduled',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors).not.toHaveLength(0);
    expect(errors[0].property).toBe('status');
  });

  it('returns an explicit continuation after a non-empty 100-row page', async () => {
    const rows = Array.from({ length: 101 }, (_, index) =>
      sessionRow(`session-page-W008-${String(index + 1).padStart(3, '0')}`),
    );
    prisma.counseling_sessions.count.mockResolvedValueOnce(137);
    prisma.counseling_sessions.findMany.mockResolvedValueOnce(rows);

    const result = await service.findAll(tenantId, tenantWide, { limit: 100 });

    expect(result.data).not.toHaveLength(0);
    expect(result.data).toHaveLength(100);
    expect(result.meta).toEqual({
      total: 137,
      limit: 100,
      hasMore: true,
      nextCursor: 'session-page-W008-100',
    });
    expect(prisma.counseling_sessions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 101,
        orderBy: [
          { session_date: 'desc' },
          { session_time: 'desc' },
          { id: 'desc' },
        ],
      }),
    );
  });

  it('uses the tenant-bound cursor and preserves the final page', async () => {
    prisma.counseling_sessions.findFirst.mockResolvedValueOnce({
      id: 'session-page-W008-100',
    });
    prisma.counseling_sessions.count.mockResolvedValueOnce(101);
    prisma.counseling_sessions.findMany.mockResolvedValueOnce([
      sessionRow('session-page-W008-101'),
    ]);

    const result = await service.findByStudent(
      tenantId,
      tenantWide,
      'student-counseling-W008',
      { limit: 100, cursor: 'session-page-W008-100' },
    );

    expect(result.data).not.toHaveLength(0);
    expect(result.data[0].id).toBe('session-page-W008-101');
    expect(result.meta.hasMore).toBe(false);
    expect(result.meta.nextCursor).toBeNull();
    expect(prisma.counseling_sessions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        cursor: { id: 'session-page-W008-100' },
        skip: 1,
      }),
    );
  });
});

describe('counseling server primitives', () => {
  const TENANT_S = '10000000-0000-4000-8000-00000000d351';
  const SCHOOL_S = '20000000-0000-4000-8000-00000000d351';
  const CASE_K = '60000000-0000-4000-8000-00000000d351';
  const COUNSELLOR_C = '30000000-0000-4000-8000-00000000d3c5';
  const TEACHER_T = '30000000-0000-4000-8000-00000000d3a5';
  const LEAD = '30000000-0000-4000-8000-00000000d3e5';
  const EVIDENCE_REF = 'RET-AUTH-2026-11';

  type Row = Record<string, unknown>;
  const as = (actorId: string): CounselingActor => ({
    tenantId: TENANT_S,
    actorId,
  });

  /** Case K: one ordinary note N beside a restricted safeguarding hold. */
  function evidenceWorld() {
    const grants: Record<string, string[]> = {
      [COUNSELLOR_C]: [
        'counseling.note.write',
        'counseling.note.read',
        'counseling.safeguarding.hold',
        'counseling.safeguarding.read',
      ],
      [TEACHER_T]: ['counseling.referral.create'],
      [LEAD]: ['counseling.safeguarding.release'],
    };
    const holds: Row[] = [];
    const notes: Row[] = [
      {
        id: 'note-n',
        tenant_id: TENANT_S,
        organization_id: SCHOOL_S,
        case_id: CASE_K,
        version: 1,
        prev_version_id: null,
        author_principal_id: COUNSELLOR_C,
        body_encrypted: 'enc(ordinary note N)',
        request_digest: 'digest-n',
        intent_id: 'intent-n',
        created_at: new Date('2026-11-12T08:00:00.000Z'),
      },
    ];
    const matches = (row: Row, where: Row) =>
      Object.entries(where).every(([key, value]) => {
        if (
          value instanceof Date ||
          value === null ||
          typeof value !== 'object'
        )
          return row[key] === value;
        if ('lte' in value) {
          const at = row[key] as Date | null;
          return at !== null && at.getTime() <= (value.lte as Date).getTime();
        }
        return false;
      });
    const tx = {
      counseling_cases: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: CASE_K, organization_id: SCHOOL_S }),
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
          return Promise.resolve(notes[notes.length - 1] ?? null);
        }),
        findMany: jest.fn(() => Promise.resolve([...notes].reverse())),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = {
            id: `note-n${notes.length + 1}`,
            created_at: new Date('2026-11-12T09:00:00.000Z'),
            ...data,
          };
          notes.push(row);
          return Promise.resolve(row);
        }),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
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
    const capability = {
      has: jest.fn(
        (_tenant: string, _school: string, actor: string, id: string) =>
          Promise.resolve((grants[actor] ?? []).includes(id)),
      ),
    } as unknown as CounselingCapabilityService;
    const encryption = {
      encrypt: jest.fn((text: string) => `enc(${text})`),
      decrypt: jest.fn((text: string) => text.slice(4, -1)),
    };
    const auditService = audit as unknown as AuditService;
    return {
      tx,
      holds,
      notes,
      audit,
      prisma: prisma as unknown as PrismaService,
      auditService,
      noteService: new CounselingCaseNotesService(
        prisma as never,
        encryption as never,
        auditService,
        capability,
      ),
      holdService: new CounselingSafeguardingService(
        prisma as never,
        auditService,
        capability,
      ),
    };
  }

  async function failure(run: Promise<unknown>): Promise<unknown> {
    return run.then(
      () => {
        throw new Error('expected a refusal');
      },
      (e: unknown) => e,
    );
  }

  it('BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it', async () => {
    const w = evidenceWorld();
    const placed = await w.holdService.placeHold(as(COUNSELLOR_C), CASE_K, {
      purpose: 'SAFEGUARDING_EVIDENCE',
      retention_authority_ref: EVIDENCE_REF,
      legal_hold: true,
      intent_id: '90000000-0000-4000-8000-00000000d351',
    } as PlaceHoldDto);
    expect(placed.state).toBe('ACTIVE');
    const heldBefore = JSON.stringify(w.holds);

    // Counsellor C edits note N while the hold exists: a new version, nothing
    // overwritten, nothing deleted, the hold untouched.
    const edited = await w.noteService.appendNote(as(COUNSELLOR_C), CASE_K, {
      body: 'ordinary note N, corrected',
      base_version: 1,
      intent_id: 'intent-n2',
    } as CreateCaseNoteDto);
    expect(edited).toMatchObject({ version: 2, prev_version_id: 'note-n' });
    expect(w.notes[0].body_encrypted).toBe('enc(ordinary note N)');
    for (const write of ['update', 'updateMany', 'delete', 'deleteMany']) {
      expect(
        w.tx.counseling_case_note_versions[
          write as 'update' | 'updateMany' | 'delete' | 'deleteMany'
        ],
      ).not.toHaveBeenCalled();
    }
    expect(JSON.stringify(w.holds)).toBe(heldBefore);
    expect(
      w.tx.counseling_safeguarding_holds.updateMany,
    ).not.toHaveBeenCalled();
    expect(w.tx.counseling_safeguarding_holds.delete).not.toHaveBeenCalled();
    expect(
      w.tx.counseling_safeguarding_holds.deleteMany,
    ).not.toHaveBeenCalled();

    // The delete attempt has no door: notes expose only append and list.
    const proto = CounselingCaseNotesController.prototype as unknown as Record<
      string,
      unknown
    >;
    const methods = Object.getOwnPropertyNames(proto)
      .filter((name) => name !== 'constructor')
      .map((name) =>
        Reflect.getMetadata(METHOD_METADATA, proto[name] as object),
      )
      .filter((method) => method !== undefined)
      .sort();
    expect(methods).toEqual([RequestMethod.GET, RequestMethod.POST].sort());
    expect(
      Object.getOwnPropertyNames(CounselingCaseNotesService.prototype).filter(
        (name) => /delete|remove|purge|destroy/i.test(name),
      ),
    ).toEqual([]);

    // Teacher T requests the held evidence: the case 404, no hold row read.
    const exposed = await failure(
      w.holdService.listHolds(as(TEACHER_T), CASE_K, { limit: 25 }),
    );
    expect(exposed).toBeInstanceOf(HttpException);
    expect((exposed as HttpException).getStatus()).toBe(404);
    const body = JSON.stringify((exposed as HttpException).getResponse());
    expect(body).not.toContain(CASE_K);
    expect(body).not.toContain(EVIDENCE_REF);
    expect(w.tx.counseling_safeguarding_holds.findMany).not.toHaveBeenCalled();

    // The assigned holder of the read purpose sees the hold, without content.
    const visible = await w.holdService.listHolds(as(COUNSELLOR_C), CASE_K, {
      limit: 25,
    });
    expect(visible.items).toHaveLength(1);
    expect(JSON.stringify(visible)).not.toContain('ordinary note N');

    // The retention period elapses while the legal hold is active: neither
    // the approved expiry path nor a release under its own capability moves it.
    w.holds[0].expires_at = new Date('2026-11-01T00:00:00.000Z');
    const expiry = await failure(
      expireSafeguardingHold(
        { prisma: w.prisma, audit: w.auditService },
        {
          tenantId: TENANT_S,
          organizationId: SCHOOL_S,
          caseId: CASE_K,
          holdId: placed.id,
        },
        {
          tenantId: TENANT_S,
          organizationId: SCHOOL_S,
          policyVersionId: '80000000-0000-4000-8000-00000000d351',
        },
        new Date('2026-11-12T12:00:00.000Z'),
      ),
    );
    expect((expiry as DomainException).code).toBe(
      ErrorCode.COUNSELING_LEGAL_HOLD_ACTIVE,
    );
    const release = await failure(
      w.holdService.releaseHold(as(LEAD), CASE_K, placed.id, {
        authority_ref: 'RETENTION-ELAPSED-2026',
      }),
    );
    expect((release as DomainException).code).toBe(
      ErrorCode.COUNSELING_LEGAL_HOLD_ACTIVE,
    );
    expect(w.holds[0].state).toBe('ACTIVE');
    expect(
      w.tx.counseling_safeguarding_holds.updateMany,
    ).not.toHaveBeenCalled();
    expect(w.tx.counseling_safeguarding_holds.delete).not.toHaveBeenCalled();
  });
});
