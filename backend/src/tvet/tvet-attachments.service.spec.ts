import { Test, TestingModule } from '@nestjs/testing';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { PrismaService } from '../prisma/prisma.service';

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
      create: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
    student_program_enrollments: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetAttachmentsService,
        { provide: PrismaService, useValue: mockPrismaService },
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
        where: { id: 'student-of-tenant-b', tenant_id: 'tenant-a' },
        select: { id: true },
      });
    });

    // R51-01: enrollment_id is a required NOT-NULL FK the portal never sends —
    // derive the student's enrollment + map supervisor_* to the real columns.
    it('derives the enrollment + maps the wire fields to the real columns', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      mockPrismaService.student_program_enrollments.findFirst.mockResolvedValue({
        id: 'enr-1',
      });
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
      const data = mockPrismaService.industry_attachments.create.mock.calls[0][0]
        .data;
      expect(data.enrollment_id).toBe('enr-1');
      expect(data.company_contact_phone).toBe('0700');
      expect(data.company_contact_email).toBe('jane@acme.test');
      expect(data).not.toHaveProperty('supervisor_phone');
      expect(data.start_date).toBeInstanceOf(Date);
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

  describe('addLogbookEntry (R8-21 sibling cross-tenant FK on create)', () => {
    // attachment_id comes from the URL and is a client FK; the parent
    // attachment must belong to the caller's tenant before the child write.
    it('rejects a logbook entry on an attachment outside the tenant', async () => {
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue(null);

      await expect(
        service.addLogbookEntry({
          tenant_id: 'tenant-a',
          attachment_id: 'att-of-tenant-b',
        } as never),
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

    it('creates the logbook entry once the attachment is owned by the tenant', async () => {
      mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
        id: 'att-1',
      });
      mockPrismaService.attachment_logbooks.create.mockResolvedValue({
        id: 'lb-1',
      });

      const result = await service.addLogbookEntry({
        tenant_id: 'tenant-a',
        attachment_id: 'att-1',
      } as never);

      expect(result).toEqual({ id: 'lb-1' });
      expect(mockPrismaService.attachment_logbooks.create).toHaveBeenCalled();
    });
  });

  describe('findLogbookEntries (R4-04 cross-tenant read IDOR)', () => {
    it('scopes the query by the caller tenant_id, not just attachment_id', async () => {
      mockPrismaService.attachment_logbooks.findMany.mockResolvedValue([
        { id: 'lb1' },
      ]);

      await service.findLogbookEntries('att-b', 'tenant-a');

      // Regression guard: WITHOUT the tenant filter the where clause would be
      // only { attachment_id }, letting tenant A read tenant B's logbook.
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
});
