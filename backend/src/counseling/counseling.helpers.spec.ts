import { NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { asPrisma } from '../common/testing/in-memory-where';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import { CounselingCapabilityService } from './counseling-capability.service';
import { completeRequest } from './counseling-disclosure.helper';
import { CounselingDisclosureService } from './counseling-disclosure.service';
import {
  DecideDisclosureDto,
  RequestDisclosureDto,
} from './dto/disclosure.dto';
import {
  toDateOnly,
  toTime,
  fetchStudentNames,
  toSessionResponse,
  toWelfareResponse,
  assertSessionExists,
  assertStudentInTenant,
  assertStudentInSchoolScope,
  assertStaffInTenant,
  composeSession,
  SessionRow,
  WelfareRow,
} from './counseling.helpers';

const sessionRow = (over: Partial<SessionRow> = {}): SessionRow =>
  ({
    id: 's-1',
    tenant_id: 't-1',
    student_id: 'stu-1',
    counselor_id: 'c-1',
    session_type: 'academic',
    session_date: new Date('2026-06-04T00:00:00.000Z'),
    session_time: new Date('1970-01-01T14:30:00.000Z'),
    duration_minutes: 45,
    reason: 'Reason',
    notes: 'Notes',
    recommendations: 'Rec',
    follow_up_required: true,
    follow_up_date: new Date('2026-06-18T00:00:00.000Z'),
    status: 'scheduled',
    parent_notified: false,
    confidential: true,
    created_at: new Date('2026-06-04T10:00:00.000Z'),
    updated_at: new Date('2026-06-04T11:00:00.000Z'),
    ...over,
  }) as SessionRow;

const welfareRow = (over: Partial<WelfareRow> = {}): WelfareRow =>
  ({
    id: 'w-1',
    tenant_id: 't-1',
    student_id: 'stu-1',
    category: 'mental_health',
    severity: 'low',
    description: 'desc',
    status: 'open',
    reported_by: 'Counselor',
    reported_at: new Date('2026-06-04T10:00:00.000Z'),
    resolved_at: null,
    resolved_by: null,
    created_at: new Date('2026-06-04T10:00:00.000Z'),
    updated_at: new Date('2026-06-04T10:00:00.000Z'),
    ...over,
  }) as WelfareRow;

const student = {
  first_name: 'Ada',
  last_name: 'Lovelace',
  admission_number: 'ADM-1',
};

describe('counseling.helpers', () => {
  describe('toDateOnly / toTime', () => {
    it('truncates a full ISO to UTC midnight', () => {
      expect(toDateOnly('2026-06-04T14:30:00.000Z').toISOString()).toBe(
        '2026-06-04T00:00:00.000Z',
      );
    });

    it('parses HH:mm and HH:mm:ss', () => {
      expect(toTime('14:30').toISOString()).toBe('1970-01-01T14:30:00.000Z');
      expect(toTime('14:30:15').toISOString()).toBe('1970-01-01T14:30:15.000Z');
    });
  });

  describe('fetchStudentNames', () => {
    const prismaWith = (rows: unknown[]) =>
      asPrisma({
        students: { findMany: jest.fn().mockResolvedValue(rows) },
      });

    it('short-circuits on empty / falsy ids without a query', async () => {
      const prisma = prismaWith([]);
      const map = await fetchStudentNames(prisma, 't-1', ['', '']);
      expect(map.size).toBe(0);
      expect(prisma.students.findMany as jest.Mock).not.toHaveBeenCalled();
    });

    it('dedupes ids and maps rows by id', async () => {
      const prisma = prismaWith([{ id: 'stu-1', ...student }]);
      const map = await fetchStudentNames(prisma, 't-1', ['stu-1', 'stu-1']);
      expect(
        (prisma.students.findMany as jest.Mock).mock.calls[0][0].where.id.in,
      ).toEqual(['stu-1']);
      expect(map.get('stu-1')).toEqual(student);
    });
  });

  describe('toSessionResponse', () => {
    it('emits both vocabularies and the combined date', () => {
      const r = toSessionResponse(sessionRow(), student);
      expect(r.session_date).toBe('2026-06-04');
      expect(r.session_time).toBe('14:30:00');
      expect(r.date).toBe('2026-06-04T14:30:00Z');
      expect(r.type).toBe(r.session_type);
      expect(r.summary).toBe(r.reason);
      expect(r.is_confidential).toBe(r.confidential);
      expect(r.follow_up_date).toBe('2026-06-18');
      expect(r.student).toEqual(student);
    });

    it('handles null time / follow_up / timestamps / student', () => {
      const r = toSessionResponse(
        sessionRow({
          session_time: null,
          follow_up_date: null,
          created_at: null as unknown as Date,
          updated_at: null as unknown as Date,
        }),
        null,
      );
      expect(r.session_time).toBeNull();
      expect(r.date).toBe('2026-06-04T00:00:00Z');
      expect(r.follow_up_date).toBeNull();
      expect(r.created_at).toBeNull();
      expect(r.updated_at).toBeNull();
      expect(r.student).toBeNull();
    });
  });

  describe('toWelfareResponse', () => {
    it('maps a row with a student', () => {
      const r = toWelfareResponse(welfareRow(), student);
      expect(r.reported_at).toBe('2026-06-04T10:00:00.000Z');
      expect(r.resolved_at).toBeNull();
      expect(r.student).toEqual(student);
    });

    it('handles null timestamps and student', () => {
      const r = toWelfareResponse(
        welfareRow({
          reported_at: null as unknown as Date,
          created_at: null as unknown as Date,
          updated_at: null as unknown as Date,
          resolved_at: new Date('2026-06-05T00:00:00.000Z'),
        }),
        null,
      );
      expect(r.reported_at).toBeNull();
      expect(r.created_at).toBeNull();
      expect(r.updated_at).toBeNull();
      expect(r.resolved_at).toBe('2026-06-05T00:00:00.000Z');
      expect(r.student).toBeNull();
    });
  });

  describe('assertSessionExists', () => {
    it('passes when a row is found', async () => {
      const prisma = asPrisma({
        counseling_sessions: {
          findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
        },
      });
      await expect(
        assertSessionExists(prisma, 't-1', 's-1'),
      ).resolves.toBeUndefined();
    });

    it('throws NotFound when absent', async () => {
      const prisma = asPrisma({
        counseling_sessions: { findFirst: jest.fn().mockResolvedValue(null) },
      });
      await expect(
        assertSessionExists(prisma, 't-1', 's-x'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('assertStudentInTenant', () => {
    it('passes when the student belongs to the tenant', async () => {
      const findFirst = jest.fn().mockResolvedValue({ id: 'stu-1' });
      const prisma = asPrisma({ students: { findFirst } });
      await expect(
        assertStudentInTenant(prisma, 't-1', 'stu-1'),
      ).resolves.toBeUndefined();
      expect(findFirst.mock.calls[0][0].where).toEqual({
        id: 'stu-1',
        tenant_id: 't-1',
        deleted_at: null,
      });
    });

    it('throws NotFound for a missing or cross-tenant student', async () => {
      const prisma = asPrisma({
        students: { findFirst: jest.fn().mockResolvedValue(null) },
      });
      await expect(
        assertStudentInTenant(prisma, 't-1', 'foreign'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('assertStudentInSchoolScope (INV-TENANCY-013, scope required)', () => {
    const scope = { tenantWide: false, organizationIds: ['school-1'] };

    it('sends tenant, soft-delete AND school predicates in one query', async () => {
      const findFirst = jest.fn().mockResolvedValue({ id: 'stu-1' });
      const prisma = asPrisma({ students: { findFirst } });
      await expect(
        assertStudentInSchoolScope(prisma, 't-1', 'stu-1', scope),
      ).resolves.toBeUndefined();
      expect(findFirst.mock.calls[0][0].where).toEqual({
        id: 'stu-1',
        tenant_id: 't-1',
        deleted_at: null,
        organization_id: { in: ['school-1'] },
      });
    });

    it('a scope with no school matches nothing (fail closed)', async () => {
      const findFirst = jest.fn().mockResolvedValue(null);
      const prisma = asPrisma({ students: { findFirst } });
      await expect(
        assertStudentInSchoolScope(prisma, 't-1', 'stu-1', {
          tenantWide: false,
          organizationIds: [],
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(findFirst.mock.calls[0][0].where.organization_id).toEqual({
        in: [],
      });
    });
  });

  describe('assertStaffInTenant', () => {
    it('returns early without a query for a falsy id', async () => {
      const findFirst = jest.fn();
      const prisma = asPrisma({ staff: { findFirst } });
      await expect(
        assertStaffInTenant(prisma, 't-1', null),
      ).resolves.toBeUndefined();
      await expect(
        assertStaffInTenant(prisma, 't-1', undefined),
      ).resolves.toBeUndefined();
      expect(findFirst).not.toHaveBeenCalled();
    });

    it('passes when the staff member belongs to the tenant', async () => {
      const findFirst = jest.fn().mockResolvedValue({ id: 'c-1' });
      const prisma = asPrisma({ staff: { findFirst } });
      await expect(
        assertStaffInTenant(prisma, 't-1', 'c-1'),
      ).resolves.toBeUndefined();
      expect(findFirst.mock.calls[0][0].where).toEqual({
        id: 'c-1',
        tenant_id: 't-1',
        deleted_at: null,
      });
    });

    it('throws NotFound for a missing or cross-tenant staff id', async () => {
      const prisma = asPrisma({
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
      });
      await expect(
        assertStaffInTenant(prisma, 't-1', 'foreign'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('composeSession', () => {
    it('attaches the matching student to a single row', async () => {
      const prisma = asPrisma({
        students: {
          findMany: jest.fn().mockResolvedValue([{ id: 'stu-1', ...student }]),
        },
      });
      const r = await composeSession(prisma, sessionRow());
      expect(r.student).toEqual(student);
    });
  });
});

describe('counseling server primitives', () => {
  const TENANT = '10000000-0000-4000-8000-00000000d341';
  const SCHOOL = '20000000-0000-4000-8000-00000000d341';
  const CASE_ID = '60000000-0000-4000-8000-00000000d341';
  const COUNSELLOR = '30000000-0000-4000-8000-00000000d3c4';
  const AUTHORIZER = '30000000-0000-4000-8000-00000000d3d4';
  const RECIPIENT = '30000000-0000-4000-8000-00000000d3e4';
  const BASIS = 'VITAL_INTEREST';

  type Row = Record<string, unknown>;
  const as = (actorId: string): CounselingActor => ({
    tenantId: TENANT,
    actorId,
  });

  /** Case K, its active policy version and the disclosure table, in memory. */
  function disclosureWorld() {
    const grants: Record<string, string[]> = {
      [COUNSELLOR]: ['counseling.disclose.request'],
      [AUTHORIZER]: ['counseling.disclose.authorize'],
      [RECIPIENT]: ['counseling.disclose.receive'],
    };
    const disclosures: Row[] = [];
    const matches = (row: Row, where: Row) =>
      Object.entries(where).every(([key, value]) =>
        value && typeof value === 'object' && 'in' in value
          ? (value as { in: unknown[] }).in.includes(row[key])
          : row[key] === value,
      );
    const tx = {
      counseling_cases: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: CASE_ID, organization_id: SCHOOL }),
      },
      counseling_case_assignments: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            where.professional_principal_id === COUNSELLOR
              ? { id: 'assignment-c' }
              : null,
          ),
        ),
      },
      counseling_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          version: 3,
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
    const capability = {
      has: jest.fn(
        (_tenant: string, _school: string, actor: string, id: string) =>
          Promise.resolve((grants[actor] ?? []).includes(id)),
      ),
      organizationsWith: jest.fn((_tenant: string, actor: string, id: string) =>
        Promise.resolve((grants[actor] ?? []).includes(id) ? [SCHOOL] : []),
      ),
    } as unknown as CounselingCapabilityService;
    const service = new CounselingDisclosureService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      capability,
    );
    return { service, disclosures, tx, audit };
  }

  const request = (over: Partial<RequestDisclosureDto> = {}) =>
    ({
      reason: 'Learner safety concern raised by the district nurse',
      recipient: 'District child protection officer',
      recipient_principal_id: RECIPIENT,
      lawful_basis_code: BASIS,
      fields: ['status', 'support_plan_summary'],
      urgency: 'ROUTINE',
      intent_id: '90000000-0000-4000-8000-00000000d341',
      ...over,
    }) as RequestDisclosureDto;

  async function codeOf(run: Promise<unknown>): Promise<string> {
    const err = await run.then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(DomainException);
    return (err as DomainException).code;
  }

  it('BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case', async () => {
    const w = disclosureWorld();
    const emergency = request({
      urgency: 'EMERGENCY',
      lawful_basis_code: undefined,
      fields: ['complete_case'],
    });

    // The element check refuses the label as a stand-in for a basis.
    expect(() => completeRequest(emergency)).toThrow(DomainException);
    // A disclosure labelled emergency with no lawful basis releases nothing.
    expect(
      await codeOf(
        w.service.requestDisclosure(as(COUNSELLOR), CASE_ID, emergency),
      ),
    ).toBe(ErrorCode.COUNSELING_DISCLOSURE_INCOMPLETE);
    // Nor does the label offered as the basis itself.
    expect(
      await codeOf(
        w.service.requestDisclosure(
          as(COUNSELLOR),
          CASE_ID,
          request({ urgency: 'EMERGENCY', lawful_basis_code: 'EMERGENCY' }),
        ),
      ),
    ).toBe(ErrorCode.COUNSELING_LAWFUL_BASIS_UNLISTED);
    expect(w.disclosures).toHaveLength(0);
    expect(w.tx.counseling_disclosures.create).not.toHaveBeenCalled();

    // A second request states reason, recipient, basis and exact fields.
    const before = await w.service.listReceived(as(RECIPIENT), { limit: 25 });
    const requested = await w.service.requestDisclosure(
      as(COUNSELLOR),
      CASE_ID,
      request(),
    );
    expect(requested).toEqual({ id: 'disclosure-1', state: 'PENDING' });
    expect(w.disclosures[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      case_id: CASE_ID,
      reason: 'Learner safety concern raised by the district nurse',
      recipient: 'District child protection officer',
      lawful_basis_code: BASIS,
      fields: ['status', 'support_plan_summary'],
      policy_version: 3,
      requested_by: COUNSELLOR,
    });

    // The authorizer rejects it: recorded, immutable, and the case stays private.
    const decided = await w.service.decideDisclosure(
      as(AUTHORIZER),
      CASE_ID,
      requested.id,
      {
        decision: 'REJECT',
        policy_reason_code: 'MINIMUM_NOT_MET',
        intent_id: '90000000-0000-4000-8000-00000000d342',
      } as DecideDisclosureDto,
    );
    expect(decided.state).toBe('REJECTED');
    expect(w.disclosures[0]).toMatchObject({
      state: 'REJECTED',
      decided_by: AUTHORIZER,
      requested_by: COUNSELLOR,
      decision_reason_code: 'MINIMUM_NOT_MET',
    });
    const after = await w.service.listReceived(as(RECIPIENT), { limit: 25 });
    expect(after).toEqual(before);
    expect(after.items).toHaveLength(0);
    expect(
      await codeOf(
        w.service.decideDisclosure(as(AUTHORIZER), CASE_ID, requested.id, {
          decision: 'APPROVE',
          policy_reason_code: 'MINIMUM_MET',
          intent_id: '90000000-0000-4000-8000-00000000d343',
        } as DecideDisclosureDto),
      ),
    ).toBe(ErrorCode.COUNSELING_DISCLOSURE_ALREADY_DECIDED);
    expect(w.disclosures[0].state).toBe('REJECTED');
    expect(
      (await w.service.listReceived(as(RECIPIENT), { limit: 25 })).items,
    ).toHaveLength(0);
  });
});
