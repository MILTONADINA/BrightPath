import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';

const APPROVE_INPUT = {
  intent_id: 'intent-placement-approve-01',
  base_version: 1,
  reason: 'Site and plan evidence reviewed',
};

describe('TvetAttachmentsService', () => {
  let service: TvetAttachmentsService;

  const mockPrismaService = {
    attachment_logbooks: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    industry_attachments: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
    placement_approvals: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    // FR-003: no declared conflicts unless a test declares one.
    placement_conflict_declarations: {
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    },
    student_program_enrollments: {
      findFirst: jest.fn(),
    },
    // FR-001: no published requirement record unless a test publishes one.
    placement_requirements: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    tenants: {
      findUnique: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
      callback(mockPrismaService),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetAttachmentsService,
        { provide: PrismaService, useValue: mockPrismaService },
        {
          provide: AuditService,
          useValue: { logAwait: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();

    service = module.get<TvetAttachmentsService>(TvetAttachmentsService);
    jest.clearAllMocks();
  });

  describe('createAttachment (R8-21 cross-tenant FK on create)', () => {
    // The body student_id is a client FK. A tenant-A caller must not be able to
    // place an attachment against tenant-B's student (which would leak B's full
    // student record on the findAttachments students include).
    it('rejects an attachment referencing a student outside the tenant', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createAttachment({
          tenant_id: 'tenant-a',
          student_id: 'student-of-tenant-b',
        } as never),
      ).rejects.toThrow(/not found/);

      expect(
        mockPrismaService.industry_attachments.create,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'student-of-tenant-b',
          tenant_id: 'tenant-a',
          deleted_at: null,
        },
        select: { id: true },
      });
    });

    // R51-01: enrollment_id is a required NOT-NULL FK the portal never sends —
    // derive the student's enrollment + map supervisor_* to the real columns.
    it('derives the enrollment + maps the wire fields to the real columns', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrismaService.student_program_enrollments.findFirst.mockResolvedValue(
        {
          id: 'enr-1',
        },
      );
      mockPrismaService.industry_attachments.create.mockResolvedValue({
        id: 'att-1',
      });

      const result = await service.createAttachment({
        tenant_id: 'tenant-a',
        student_id: 'stu-1',
        company_name: 'Acme Ltd',
        supervisor_name: 'Jane',
        supervisor_phone: '0700',
        supervisor_email: 'jane@acme.test',
        start_date: '2026-01-01',
        end_date: '2026-03-01',
      });

      expect(result).toEqual({ id: 'att-1' });
      const data =
        mockPrismaService.industry_attachments.create.mock.calls[0][0].data;
      expect(data.enrollment_id).toBe('enr-1');
      expect(data.company_contact_phone).toBe('0700');
      expect(data.company_contact_email).toBe('jane@acme.test');
      expect(data).not.toHaveProperty('supervisor_phone');
      expect(data.start_date).toBeInstanceOf(Date);
    });

    // R78: the create path is the sibling of the R63 PATCH hole — a TEACHER
    // POSTing `status: 'ongoing'` would land an already-running placement,
    // skipping the ADMIN/PRINCIPAL-only approve/start endpoints (so approved_by
    // and approval_date stay NULL) and become immediately gradeable.
    it('R78: createAttachment ignores a client-supplied status (state-machine bypass closed)', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrismaService.student_program_enrollments.findFirst.mockResolvedValue(
        {
          id: 'enr-1',
        },
      );
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue(null);
      mockPrismaService.industry_attachments.create.mockResolvedValue({
        id: 'att-1',
      });

      // Cast to bypass the now-narrowed type — the wire body can still carry it.
      await service.createAttachment({
        tenant_id: 'tenant-a',
        student_id: 'stu-1',
        company_name: 'Acme Ltd',
        start_date: '2026-01-01',
        end_date: '2026-03-01',
        status: 'ongoing',
      } as never);

      const data =
        mockPrismaService.industry_attachments.create.mock.calls[0][0].data;
      // Never written -> the row lands on the column default `pending`.
      expect(data.status).toBeUndefined();
      expect(data).not.toHaveProperty('status');
    });

    it('404s when the student has no program enrollment', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrismaService.student_program_enrollments.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        service.createAttachment({
          tenant_id: 'tenant-a',
          student_id: 'stu-1',
          company_name: 'Acme Ltd',
          start_date: '2026-01-01',
          end_date: '2026-03-01',
        }),
      ).rejects.toThrow(/enrollment/i);
      expect(
        mockPrismaService.industry_attachments.create,
      ).not.toHaveBeenCalled();
    });
  });

  // R86-03: idempotency — a double-submit of the same active placement
  // (tenant_id, enrollment_id, company_name, start_date) returns the prior row
  // instead of inserting a duplicate attachment.
  describe('createAttachment idempotency (R86-03)', () => {
    it('dedups a double-submit and returns the prior row (no second insert)', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrismaService.student_program_enrollments.findFirst.mockResolvedValue(
        {
          id: 'enr-1',
        },
      );
      const prior = { id: 'att-prior' };
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue(prior);

      const result = await service.createAttachment({
        tenant_id: 'tenant-a',
        student_id: 'stu-1',
        company_name: 'Acme Ltd',
        start_date: '2026-01-01',
        end_date: '2026-03-01',
      });

      expect(result).toEqual(prior);
      const where =
        mockPrismaService.industry_attachments.findFirst.mock.calls[0][0].where;
      expect(where.tenant_id).toBe('tenant-a');
      expect(where.enrollment_id).toBe('enr-1');
      expect(where.company_name).toBe('Acme Ltd');
      expect(where.start_date).toBeInstanceOf(Date);
      // Terminal placements must NOT block a fresh one.
      expect(where.status).toEqual({
        notIn: ['completed', 'rejected', 'cancelled'],
      });
      expect(
        mockPrismaService.industry_attachments.create,
      ).not.toHaveBeenCalled();
    });
  });

  // R91: an industry attachment must not end before it starts. Both the create
  // and update paths enforce end_date >= start_date (equality legal: a one-day
  // placement). A bad span is rejected BEFORE any persistence.
  describe('date-order guard (R91, end_date >= start_date)', () => {
    it('createAttachment rejects end before start (no idempotency read, no insert)', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrismaService.student_program_enrollments.findFirst.mockResolvedValue(
        { id: 'enr-1' },
      );

      await expect(
        service.createAttachment({
          tenant_id: 'tenant-a',
          student_id: 'stu-1',
          company_name: 'Acme Ltd',
          start_date: '2026-03-01',
          end_date: '2026-01-01',
        }),
      ).rejects.toThrow(/end_date must be on or after start_date/);

      expect(
        mockPrismaService.industry_attachments.findFirst,
      ).not.toHaveBeenCalled();
      expect(
        mockPrismaService.industry_attachments.create,
      ).not.toHaveBeenCalled();
    });

    it('createAttachment allows a single-day placement (start == end)', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrismaService.student_program_enrollments.findFirst.mockResolvedValue(
        { id: 'enr-1' },
      );
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue(null);
      mockPrismaService.industry_attachments.create.mockResolvedValue({
        id: 'att-1',
      });

      await expect(
        service.createAttachment({
          tenant_id: 'tenant-a',
          student_id: 'stu-1',
          company_name: 'Acme Ltd',
          start_date: '2026-02-01',
          end_date: '2026-02-01',
        }),
      ).resolves.toEqual({ id: 'att-1' });
    });

    it('updateAttachment rejects when only end_date is patched below the stored start', async () => {
      // Stored span starts 2026-02-01; patch pulls end back to 2026-01-01.
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        id: 'att-1',
        start_date: new Date('2026-02-01'),
        end_date: new Date('2026-03-01'),
      });

      await expect(
        service.updateAttachment('att-1', 'tenant-a', {
          end_date: '2026-01-01',
        }),
      ).rejects.toThrow(/end_date must be on or after start_date/);

      expect(
        mockPrismaService.industry_attachments.update,
      ).not.toHaveBeenCalled();
    });

    it('R63: updateAttachment does NOT write status (state-machine bypass closed)', async () => {
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        id: 'att-1',
        start_date: new Date('2026-02-01'),
        end_date: new Date('2026-03-01'),
      });
      mockPrismaService.industry_attachments.update.mockResolvedValue({
        id: 'att-1',
      });

      // A caller trying to jump the approval/grade state machine via the generic
      // PATCH (cast to bypass the now-narrowed type) must NOT reach the status
      // column — status changes go only through the CAS transition endpoints.
      await service.updateAttachment('att-1', 'tenant-a', {
        company_name: 'Acme',
        status: 'completed',
      } as never);
      const data =
        mockPrismaService.industry_attachments.update.mock.calls[0][0].data;
      expect(data.status).toBeUndefined();
      expect(data.company_name).toBe('Acme');
    });
  });

  // TOCTOU: each status transition is an atomic compare-and-set — guarded
  // updateMany scoped by tenant_id + expected source status, then a re-read. A
  // concurrent double-flip -> 409; an absent/foreign row -> 404.
  describe('status transitions (compare-and-set)', () => {
    it('approveAttachment flips pending->approved on a winning claim', async () => {
      mockPrismaService.placement_approvals.findFirst.mockResolvedValue(null);
      mockPrismaService.industry_attachments.findFirst
        .mockResolvedValueOnce({
          id: 'att-1',
          status: 'pending',
          proposed_by: 'proposer-1',
          placement_version: 1,
        })
        .mockResolvedValueOnce({ id: 'att-1', status: 'approved' });
      mockPrismaService.industry_attachments.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.placement_approvals.create.mockResolvedValue({
        id: 'dec-1',
        intent_id: APPROVE_INPUT.intent_id,
      });
      const res = (await service.approveAttachment(
        'att-1',
        'tenant-a',
        'approver-1',
        APPROVE_INPUT,
      )) as { approval: { id: string }; attachment: { status: string } };
      expect(res.approval.id).toBe('dec-1');
      expect(res.attachment.status).toBe('approved');
      const call =
        mockPrismaService.industry_attachments.updateMany.mock.calls[0][0];
      // Guard is keyed on tenant + the expected SOURCE status and base version.
      expect(call.where).toEqual({
        id: 'att-1',
        tenant_id: 'tenant-a',
        status: 'pending',
        placement_version: 1,
      });
      expect(call.data.status).toBe('approved');
      // PII clamp: the response re-read projects identity fields only — never
      // national_id / date_of_birth / guardian_* to the TEACHER caller.
      const reread =
        mockPrismaService.industry_attachments.findFirst.mock.calls[1][0];
      expect(reread.include.students).toEqual({
        select: STUDENT_IDENTITY_SELECT,
      });
      const studentSelect = reread.include.students.select;
      expect(studentSelect.national_id).toBeUndefined();
      expect(studentSelect.date_of_birth).toBeUndefined();
      expect(
        Object.keys(studentSelect).some((k: string) =>
          k.startsWith('guardian_'),
        ),
      ).toBe(false);
    });

    it('approveAttachment 409s on a concurrent double-approve (count===0, row still present)', async () => {
      mockPrismaService.placement_approvals.findFirst.mockResolvedValue(null);
      mockPrismaService.industry_attachments.findFirst.mockResolvedValueOnce({
        id: 'att-1',
        status: 'pending',
        proposed_by: 'proposer-1',
        placement_version: 1,
      });
      mockPrismaService.industry_attachments.updateMany.mockResolvedValue({
        count: 0,
      });
      // The row exists in-tenant but already left 'pending' -> conflict, not 404.
      await expect(
        service.approveAttachment(
          'att-1',
          'tenant-a',
          'approver-1',
          APPROVE_INPUT,
        ),
      ).rejects.toBeInstanceOf(DomainException);
    });

    it('approveAttachment stamps approval_date as the tenant-local UTC-midnight date, not the raw instant (UTC+3 near midnight)', async () => {
      // approval_date is @db.Date. At 2026-07-18T23:00Z a UTC+3 tenant's local day
      // has already rolled to 2026-07-19; the stored value must be that
      // tenant-local calendar date at UTC midnight, NOT new Date() which Postgres
      // would truncate to the UTC 18th (off-by-one east of UTC).
      jest.useFakeTimers().setSystemTime(new Date('2026-07-18T23:00:00.000Z'));
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      mockPrismaService.placement_approvals.findFirst.mockResolvedValue(null);
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        id: 'att-1',
        status: 'pending',
        proposed_by: 'proposer-1',
        placement_version: 1,
      });
      mockPrismaService.industry_attachments.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.placement_approvals.create.mockResolvedValue({
        id: 'dec-1',
      });

      await service.approveAttachment(
        'att-1',
        'tenant-a',
        'approver-1',
        APPROVE_INPUT,
      );

      const call =
        mockPrismaService.industry_attachments.updateMany.mock.calls[0][0];
      expect(call.data.approval_date.getTime()).toBe(
        Date.parse('2026-07-19T00:00:00.000Z'),
      );
      jest.useRealTimers();
    });

    it('approveAttachment 404s when the row is absent in the tenant', async () => {
      mockPrismaService.placement_approvals.findFirst.mockResolvedValue(null);
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue(null);
      await expect(
        service.approveAttachment(
          'att-x',
          'tenant-a',
          'approver-1',
          APPROVE_INPUT,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('gradeAttachment 409s on a concurrent flip off ongoing', async () => {
      mockPrismaService.industry_attachments.updateMany.mockResolvedValue({
        count: 0,
      });
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        id: 'att-1',
      });
      await expect(
        service.gradeAttachment('att-1', 'tenant-a', {
          industry_supervisor_score: 80,
          institution_assessor_score: 90,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      // CAS guard keyed on 'ongoing' with the averaged final score.
      const call =
        mockPrismaService.industry_attachments.updateMany.mock.calls[0][0];
      expect(call.where.status).toBe('ongoing');
      expect(call.data.final_score).toBe(85);
    });
  });

  describe('findAttachments ongoing filter (@db.Date off-by-one)', () => {
    afterEach(() => jest.useRealTimers());

    it('gte-bounds end_date at the tenant-local start-of-day so a same-day-ending attachment is still listed', async () => {
      // Freeze mid-afternoon UTC: the instant (new Date()) carries a nonzero
      // time-of-day, but end_date is @db.Date (calendar date at UTC midnight).
      jest.useFakeTimers().setSystemTime(new Date('2026-07-16T14:30:00.000Z'));
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'UTC',
      });
      mockPrismaService.industry_attachments.findMany.mockResolvedValue([]);

      await service.findAttachments('tenant-a', { ongoing: true });

      const where =
        mockPrismaService.industry_attachments.findMany.mock.calls[0][0].where;
      // Boundary is today's calendar date at UTC midnight, NOT the 14:30 instant.
      const startOfToday = Date.parse('2026-07-16T00:00:00.000Z');
      expect(where.end_date.gte.getTime()).toBe(startOfToday);
      // An attachment ending TODAY (stored at UTC midnight) satisfies the gte and
      // stays in the result set; the old `new Date()` bound would have dropped it.
      const endsToday = new Date('2026-07-16T00:00:00.000Z');
      expect(endsToday.getTime()).toBeGreaterThanOrEqual(
        where.end_date.gte.getTime(),
      );
    });

    it('lte-bounds start_date at the tenant-local start-of-day, NOT new Date(), so a same-day-starting attachment in a UTC+ tenant is still listed', async () => {
      // UTC+3 tenant late in the UTC day: the tenant-local day has rolled to
      // 2026-07-19 while UTC is still 2026-07-18T23:00. A same-day-starting
      // attachment stores start_date as the @db.Date 2026-07-19 (UTC midnight).
      jest.useFakeTimers().setSystemTime(new Date('2026-07-18T23:00:00.000Z'));
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      mockPrismaService.industry_attachments.findMany.mockResolvedValue([]);

      await service.findAttachments('tenant-a', { ongoing: true });

      const where =
        mockPrismaService.industry_attachments.findMany.mock.calls[0][0].where;
      // Bound must be tenant-local start-of-day (2026-07-19 at UTC midnight),
      // NOT the 2026-07-18T23:00 instant a `new Date()` would produce.
      const startOfLocalDay = Date.parse('2026-07-19T00:00:00.000Z');
      expect(where.start_date.lte.getTime()).toBe(startOfLocalDay);
      expect(where.start_date.lte.getTime()).toBeGreaterThan(
        Date.now(), // 2026-07-18T23:00Z frozen instant — the buggy bound
      );
      // A same-day-starting attachment (start_date 2026-07-19 @ UTC midnight)
      // satisfies lte and stays listed; the old `new Date()` bound dropped it.
      const startsToday = new Date('2026-07-19T00:00:00.000Z');
      expect(startsToday.getTime()).toBeLessThanOrEqual(
        where.start_date.lte.getTime(),
      );
    });

    it('upcoming filter gt-bounds start_date at the tenant-local start-of-day, NOT new Date(), so a placement starting TOMORROW in a UTC+ tenant is upcoming and one starting TODAY is not', async () => {
      // UTC+3 tenant late in the UTC day: local day is 2026-07-19 while UTC is
      // still 2026-07-18T23:00. start_date is @db.Date; a `new Date()` bound
      // (2026-07-18T23:00Z) would treat a placement starting TODAY (2026-07-19
      // @ UTC midnight) as upcoming, because that midnight instant is > 23:00Z.
      jest.useFakeTimers().setSystemTime(new Date('2026-07-18T23:00:00.000Z'));
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      mockPrismaService.industry_attachments.findMany.mockResolvedValue([]);

      await service.findAttachments('tenant-a', { upcoming: true });

      const where =
        mockPrismaService.industry_attachments.findMany.mock.calls[0][0].where;
      // Bound is tenant-local start-of-day (2026-07-19 @ UTC midnight), NOT the
      // frozen 2026-07-18T23:00Z instant.
      const startOfLocalDay = Date.parse('2026-07-19T00:00:00.000Z');
      expect(where.start_date.gt.getTime()).toBe(startOfLocalDay);
      // A placement starting TODAY (2026-07-19 @ UTC midnight) is NOT > the
      // bound, so it is excluded from 'upcoming'; the old instant bound leaked it.
      const startsToday = new Date('2026-07-19T00:00:00.000Z');
      expect(startsToday.getTime()).not.toBeGreaterThan(
        where.start_date.gt.getTime(),
      );
    });
  });
});
