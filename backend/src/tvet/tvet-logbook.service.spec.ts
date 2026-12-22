import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TvetLogbookService } from './tvet-logbook.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TvetLogbookService', () => {
  let service: TvetLogbookService;

  const mockPrismaService = {
    attachment_logbooks: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    industry_attachments: {
      findFirst: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
  };

  // Staff context — isStudentOnlyCaller is false, so the R62 self-check bypasses.
  const staffOwner = (tenantId = 'tenant-a') => ({
    userId: 'u-staff',
    userRoles: ['admin'],
    tenantId,
  });
  // Student-only caller — the R62 self-check applies.
  const studentOwner = (tenantId = 'tenant-a') => ({
    userId: 'auth-student-1',
    userRoles: ['student'],
    tenantId,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetLogbookService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<TvetLogbookService>(TvetLogbookService);
    jest.clearAllMocks();
  });

  describe('addLogbookEntry (R8-21 sibling cross-tenant FK on create)', () => {
    it('rejects a logbook entry on an attachment outside the tenant', async () => {
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue(null);

      await expect(
        service.addLogbookEntry(
          { tenant_id: 'tenant-a', attachment_id: 'att-of-tenant-b' } as never,
          staffOwner(),
        ),
      ).rejects.toThrow('Attachment not found');

      expect(
        mockPrismaService.attachment_logbooks.create,
      ).not.toHaveBeenCalled();
      expect(
        mockPrismaService.industry_attachments.findFirst,
      ).toHaveBeenCalledWith({
        where: { id: 'att-of-tenant-b', tenant_id: 'tenant-a' },
        select: { id: true },
      });
    });

    it('creates the entry once the attachment is owned by the tenant (staff)', async () => {
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        id: 'att-1',
      });
      mockPrismaService.attachment_logbooks.create.mockResolvedValue({
        id: 'lb-1',
      });

      const result = await service.addLogbookEntry(
        {
          tenant_id: 'tenant-a',
          attachment_id: 'att-1',
          entry_date: '2024-06-01',
          activities_description: 'Welding practice',
          week_number: 1,
        },
        staffOwner(),
      );

      expect(result).toEqual({ id: 'lb-1' });
      // Verify the explicit named-field mapping reaches prisma (no blind cast).
      expect(mockPrismaService.attachment_logbooks.create).toHaveBeenCalledWith(
        {
          data: expect.objectContaining({
            tenant_id: 'tenant-a',
            attachment_id: 'att-1',
            activities_description: 'Welding practice',
            week_number: 1,
          }),
        },
      );
    });
  });

  describe('addLogbookEntry (R62 within-tenant write IDOR)', () => {
    it("rejects a student writing to a classmate's attachment (403)", async () => {
      // tenant gate passes (same tenant), then ownership resolve returns a
      // classmate's student id the caller does not own.
      mockPrismaService.industry_attachments.findFirst
        .mockResolvedValueOnce({ id: 'att-1' })
        .mockResolvedValueOnce({ student_id: 'classmate' });
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.addLogbookEntry(
          { tenant_id: 'tenant-a', attachment_id: 'att-1' } as never,
          studentOwner(),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        mockPrismaService.attachment_logbooks.create,
      ).not.toHaveBeenCalled();
    });

    it('allows a student writing to their OWN attachment', async () => {
      mockPrismaService.industry_attachments.findFirst
        .mockResolvedValueOnce({ id: 'att-1' })
        .mockResolvedValueOnce({ student_id: 'own-student' });
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 'own-student',
      });
      mockPrismaService.attachment_logbooks.create.mockResolvedValue({
        id: 'lb-1',
      });

      const result = await service.addLogbookEntry(
        { tenant_id: 'tenant-a', attachment_id: 'att-1' } as never,
        studentOwner(),
      );

      expect(result).toEqual({ id: 'lb-1' });
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'own-student',
          profile_id: 'auth-student-1',
          tenant_id: 'tenant-a',
        },
        select: { id: true },
      });
    });
  });

  describe('addLogbookEntry — supervisor-attestation escalation', () => {
    const ownByStudent = () => {
      mockPrismaService.industry_attachments.findFirst
        .mockResolvedValueOnce({ id: 'att-1' })
        .mockResolvedValueOnce({ student_id: 'own-student' });
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 'own-student',
      });
      mockPrismaService.attachment_logbooks.create.mockResolvedValue({
        id: 'lb-1',
      });
    };

    it('strips supervisor sign-off fields a student tries to self-forge on create', async () => {
      ownByStudent();

      await service.addLogbookEntry(
        {
          tenant_id: 'tenant-a',
          attachment_id: 'att-1',
          entry_date: '2024-06-01',
          activities_description: 'Welding',
          supervisor_comments: 'Forged — looks great',
          supervisor_signature_url: 'https://evil/sig.png',
        },
        studentOwner(),
      );

      const data =
        mockPrismaService.attachment_logbooks.create.mock.calls[0][0].data;
      // Student's own content is kept...
      expect(data.activities_description).toBe('Welding');
      // ...but the supervisor attestation is stripped (undefined, not written).
      expect(data.supervisor_comments).toBeUndefined();
      expect(data.supervisor_signature_url).toBeUndefined();
    });

    it('keeps supervisor sign-off fields when an instructor (staff) creates the entry', async () => {
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        id: 'att-1',
      });
      mockPrismaService.attachment_logbooks.create.mockResolvedValue({
        id: 'lb-1',
      });

      await service.addLogbookEntry(
        {
          tenant_id: 'tenant-a',
          attachment_id: 'att-1',
          entry_date: '2024-06-01',
          activities_description: 'Welding',
          supervisor_comments: 'Good work',
          supervisor_signature_url: 'https://files/sig.png',
        },
        { userId: 'u-staff', userRoles: ['instructor'], tenantId: 'tenant-a' },
      );

      const data =
        mockPrismaService.attachment_logbooks.create.mock.calls[0][0].data;
      expect(data.supervisor_comments).toBe('Good work');
      expect(data.supervisor_signature_url).toBe('https://files/sig.png');
    });
  });

  describe('findLogbookEntries (R4-04 cross-tenant read IDOR)', () => {
    it('scopes the query by the caller tenant_id, not just attachment_id', async () => {
      mockPrismaService.attachment_logbooks.findMany.mockResolvedValue([
        { id: 'lb1' },
      ]);

      await service.findLogbookEntries('att-b', 'tenant-a');

      expect(
        mockPrismaService.attachment_logbooks.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { attachment_id: 'att-b', tenant_id: 'tenant-a' },
        }),
      );
    });

    it('fails closed when tenant context is missing (matches no rows)', async () => {
      mockPrismaService.attachment_logbooks.findMany.mockResolvedValue([]);

      await service.findLogbookEntries('att-b');

      expect(
        mockPrismaService.attachment_logbooks.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { attachment_id: 'att-b', tenant_id: '' },
        }),
      );
    });
  });

  describe('updateLogbookEntry', () => {
    it('throws Forbidden when no tenant context', async () => {
      await expect(
        service.updateLogbookEntry('lb-1', {} as never, staffOwner('')),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('throws NotFound when the entry is outside the tenant', async () => {
      mockPrismaService.attachment_logbooks.findFirst.mockResolvedValue(null);

      await expect(
        service.updateLogbookEntry('lb-1', {} as never, staffOwner()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        mockPrismaService.attachment_logbooks.update,
      ).not.toHaveBeenCalled();
    });

    it('updates when staff and the entry is in tenant', async () => {
      // FR-017 (feature-92): the edit first checks the entry's placement is
      // still open, read under the caller tenant.
      mockPrismaService.attachment_logbooks.findFirst.mockResolvedValue({
        id: 'lb-1',
        attachment_id: 'att-1',
      });
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        status: 'active',
      });
      mockPrismaService.attachment_logbooks.update.mockResolvedValue({
        id: 'lb-1',
      });

      const result = await service.updateLogbookEntry(
        'lb-1',
        { skills_learned: 'Welding' } as never,
        staffOwner(),
      );

      expect(result).toEqual({ id: 'lb-1' });
      expect(
        mockPrismaService.industry_attachments.findFirst,
      ).toHaveBeenCalledWith({
        where: { id: 'att-1', tenant_id: 'tenant-a' },
        select: { status: true },
      });
      expect(mockPrismaService.attachment_logbooks.update).toHaveBeenCalled();
      // INV-TENANCY-001: the write itself is predicated on the caller tenant.
      expect(
        mockPrismaService.attachment_logbooks.update.mock.calls[0][0].where,
      ).toEqual({ id: 'lb-1', tenant_id: 'tenant-a' });
    });

    it("rejects a student editing a classmate's entry (403)", async () => {
      // tenant gate finds the entry; ownership resolve finds the entry's parent
      // attachment, whose student the caller does not own.
      mockPrismaService.attachment_logbooks.findFirst
        .mockResolvedValueOnce({ id: 'lb-1' }) // tenant gate
        .mockResolvedValueOnce({ attachment_id: 'att-1' }); // entry->attachment
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        student_id: 'classmate',
      });
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.updateLogbookEntry('lb-1', {} as never, studentOwner()),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        mockPrismaService.attachment_logbooks.update,
      ).not.toHaveBeenCalled();
    });

    it('allows a student editing their OWN entry', async () => {
      mockPrismaService.attachment_logbooks.findFirst
        .mockResolvedValueOnce({ id: 'lb-1', attachment_id: 'att-1' })
        .mockResolvedValueOnce({ attachment_id: 'att-1' });
      mockPrismaService.industry_attachments.findFirst
        .mockResolvedValueOnce({ student_id: 'own-student' }) // ownership
        .mockResolvedValueOnce({ status: 'active' }); // FR-017 placement open
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 'own-student',
      });
      mockPrismaService.attachment_logbooks.update.mockResolvedValue({
        id: 'lb-1',
      });

      const result = await service.updateLogbookEntry(
        'lb-1',
        { skills_learned: 'Wiring' } as never,
        studentOwner(),
      );

      expect(result).toEqual({ id: 'lb-1' });
    });

    it('strips supervisor sign-off fields a student tries to patch (own entry)', async () => {
      mockPrismaService.attachment_logbooks.findFirst
        .mockResolvedValueOnce({ id: 'lb-1', attachment_id: 'att-1' })
        .mockResolvedValueOnce({ attachment_id: 'att-1' });
      mockPrismaService.industry_attachments.findFirst
        .mockResolvedValueOnce({ student_id: 'own-student' }) // ownership
        .mockResolvedValueOnce({ status: 'active' }); // FR-017 placement open
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 'own-student',
      });
      mockPrismaService.attachment_logbooks.update.mockResolvedValue({
        id: 'lb-1',
      });

      await service.updateLogbookEntry(
        'lb-1',
        {
          skills_learned: 'Wiring',
          supervisor_comments: 'Forged approval',
          supervisor_signature_url: 'https://evil/sig.png',
        } as never,
        studentOwner(),
      );

      const data =
        mockPrismaService.attachment_logbooks.update.mock.calls[0][0].data;
      expect(data.skills_learned).toBe('Wiring');
      expect(data.supervisor_comments).toBeUndefined();
      expect(data.supervisor_signature_url).toBeUndefined();
    });

    it('keeps supervisor sign-off fields when an instructor (staff) patches the entry', async () => {
      mockPrismaService.attachment_logbooks.findFirst.mockResolvedValue({
        id: 'lb-1',
        attachment_id: 'att-1',
      });
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        status: 'active',
      });
      mockPrismaService.attachment_logbooks.update.mockResolvedValue({
        id: 'lb-1',
      });

      await service.updateLogbookEntry(
        'lb-1',
        {
          supervisor_comments: 'Verified',
          supervisor_signature_url: 'https://files/sig.png',
        } as never,
        { userId: 'u-staff', userRoles: ['instructor'], tenantId: 'tenant-a' },
      );

      const data =
        mockPrismaService.attachment_logbooks.update.mock.calls[0][0].data;
      expect(data.supervisor_comments).toBe('Verified');
      expect(data.supervisor_signature_url).toBe('https://files/sig.png');
    });
  });

  describe('approveLogbookEntry', () => {
    it('throws Forbidden when no tenant context', async () => {
      await expect(
        service.approveLogbookEntry('lb-1', 'approver-1', ''),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('throws NotFound when the entry is outside the tenant', async () => {
      mockPrismaService.attachment_logbooks.findFirst.mockResolvedValue(null);

      await expect(
        service.approveLogbookEntry('lb-1', 'approver-1', 'tenant-a'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    // STRICTER REWRITE of the previous 'stamps the approver comment' test,
    // which only asserted the MOCKED RETURN VALUE of prisma.update and so
    // passed no matter what payload the service actually wrote. It now asserts
    // the payload sent to the DB.
    it('stamps the approver on an entry with no prior supervisor comment', async () => {
      mockPrismaService.attachment_logbooks.findFirst.mockResolvedValue({
        id: 'lb-1',
        supervisor_comments: null,
      });
      mockPrismaService.attachment_logbooks.update.mockResolvedValue({
        id: 'lb-1',
        supervisor_comments: 'Approved by approver-1',
      });

      const result = await service.approveLogbookEntry(
        'lb-1',
        'approver-1',
        'tenant-a',
      );

      const data =
        mockPrismaService.attachment_logbooks.update.mock.calls[0][0].data;
      expect(data.supervisor_comments).toBe('Approved by approver-1');
      expect(result.supervisor_comments).toBe('Approved by approver-1');
    });

    // DATA-LOSS REGRESSION GUARD: approval must never overwrite the
    // supervisor's written assessment — it is free text with no copy anywhere.
    it('preserves the supervisor prose and prepends the approval stamp', async () => {
      mockPrismaService.attachment_logbooks.findFirst.mockResolvedValue({
        id: 'lb-1',
        supervisor_comments:
          'Trainee showed strong lathe technique but must improve PPE discipline.',
      });
      mockPrismaService.attachment_logbooks.update.mockResolvedValue({
        id: 'lb-1',
      });

      await service.approveLogbookEntry('lb-1', 'approver-1', 'tenant-a');

      const data =
        mockPrismaService.attachment_logbooks.update.mock.calls[0][0].data;
      // The original assessment survives verbatim...
      expect(data.supervisor_comments).toContain(
        'Trainee showed strong lathe technique but must improve PPE discipline.',
      );
      // ...and the portal's isEntryApproved contract
      // (supervisor_comments.startsWith('Approved by')) still holds.
      expect(
        data.supervisor_comments.startsWith('Approved by approver-1'),
      ).toBe(true);
      expect(data.supervisor_comments).toBe(
        'Approved by approver-1\n\nTrainee showed strong lathe technique but must improve PPE discipline.',
      );
      expect(data.updated_at).toBeInstanceOf(Date);
    });

    it('is a no-op when the same approver re-approves (no stamp stacking)', async () => {
      const already = {
        id: 'lb-1',
        supervisor_comments: 'Approved by approver-1\n\nGood week overall.',
      };
      mockPrismaService.attachment_logbooks.findFirst.mockResolvedValue(
        already,
      );

      const result = await service.approveLogbookEntry(
        'lb-1',
        'approver-1',
        'tenant-a',
      );

      expect(
        mockPrismaService.attachment_logbooks.update,
      ).not.toHaveBeenCalled();
      expect(result).toBe(already);
    });

    // Whitespace-only prose is not content worth keeping, but it must still not
    // suppress the stamp.
    it('stamps over a whitespace-only prior comment', async () => {
      mockPrismaService.attachment_logbooks.findFirst.mockResolvedValue({
        id: 'lb-1',
        supervisor_comments: '   ',
      });
      mockPrismaService.attachment_logbooks.update.mockResolvedValue({
        id: 'lb-1',
      });

      await service.approveLogbookEntry('lb-1', 'approver-2', 'tenant-a');

      const data =
        mockPrismaService.attachment_logbooks.update.mock.calls[0][0].data;
      expect(data.supervisor_comments).toBe('Approved by approver-2');
    });

    // Tenant scope on the pre-read is the only isolation (service_role bypasses
    // RLS) — assert it is still there.
    it('reads the entry scoped by tenant before approving', async () => {
      mockPrismaService.attachment_logbooks.findFirst.mockResolvedValue({
        id: 'lb-1',
        supervisor_comments: null,
      });
      mockPrismaService.attachment_logbooks.update.mockResolvedValue({});

      await service.approveLogbookEntry('lb-1', 'approver-1', 'tenant-a');

      expect(
        mockPrismaService.attachment_logbooks.findFirst,
      ).toHaveBeenCalledWith({ where: { id: 'lb-1', tenant_id: 'tenant-a' } });
    });
  });
});
