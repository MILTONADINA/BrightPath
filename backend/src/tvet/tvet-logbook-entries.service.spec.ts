import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TvetLogbookEntriesService } from './tvet-logbook-entries.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TvetLogbookEntriesService', () => {
  let service: TvetLogbookEntriesService;

  const mockPrismaService = {
    industry_attachments: { findFirst: jest.fn() },
    attachment_logbooks: { create: jest.fn() },
    students: { findFirst: jest.fn() },
  };

  const input = {
    attachment_id: 'ia1',
    entry_date: '2026-06-10',
    activities_description: 'Wired a panel',
    skills_learned: 'Crimping',
    hours_worked: 8,
  };

  // Staff caller — the R62 self-check bypasses for non-student roles.
  const staffOwner = (tenantId = 't1') => ({
    userId: 'u-staff',
    userRoles: ['admin'],
    tenantId,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetLogbookEntriesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<TvetLogbookEntriesService>(TvetLogbookEntriesService);
  });

  afterEach(() => jest.clearAllMocks());

  it('creates a tenant-scoped entry when the attachment is in tenant', async () => {
    mockPrismaService.industry_attachments.findFirst.mockResolvedValue({
      id: 'ia1',
    });
    mockPrismaService.attachment_logbooks.create.mockResolvedValue({
      id: 'lb1',
    });

    const result = await service.createLogbookEntry(staffOwner(), {
      ...input,
      supervisor_comments: 'Mentor sign-off',
    });

    expect(result.id).toBe('lb1');
    expect(mockPrismaService.attachment_logbooks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        attachment_id: 'ia1',
        activities_description: 'Wired a panel',
        // hours_worked is persisted so the portal's per-entry + Total Hours
        // summary reflect real data.
        hours_worked: 8,
        // R101: staff (non-student) caller retains the supervisor attestation.
        supervisor_comments: 'Mentor sign-off',
      }),
    });
  });

  it('rejects with Forbidden when no tenant context', async () => {
    await expect(
      service.createLogbookEntry(staffOwner(''), input),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      mockPrismaService.industry_attachments.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('rejects when the attachment is not in the caller tenant', async () => {
    mockPrismaService.industry_attachments.findFirst.mockResolvedValue(null);

    await expect(
      service.createLogbookEntry(staffOwner(), {
        ...input,
        attachment_id: 'ia-other',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mockPrismaService.attachment_logbooks.create).not.toHaveBeenCalled();
  });

  // R62 (within-tenant write IDOR): the route grants STUDENT. A student-only
  // caller may only write to the logbook of THEIR OWN attachment — the
  // attachment's student must be owned by this auth user (students.profile_id ==
  // caller sub). A classmate's in-tenant attachment is rejected with 403.
  describe('R62 student self-ownership', () => {
    const studentOwner = {
      userId: 'auth-student-1',
      userRoles: ['student'],
      tenantId: 't1',
    };

    it("rejects a student adding an entry to a classmate's attachment (403)", async () => {
      mockPrismaService.industry_attachments.findFirst
        // tenant gate in the service
        .mockResolvedValueOnce({ id: 'ia1' })
        // ownership resolve in assertAttachmentOwnedBySelf
        .mockResolvedValueOnce({ student_id: 'classmate' });
      // the caller does not own the classmate's student row
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createLogbookEntry(studentOwner, input),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        mockPrismaService.attachment_logbooks.create,
      ).not.toHaveBeenCalled();
    });

    it('allows a student writing to their OWN attachment', async () => {
      mockPrismaService.industry_attachments.findFirst
        .mockResolvedValueOnce({ id: 'ia1' })
        .mockResolvedValueOnce({ student_id: 'own-student' })
        // FR-017 (feature-92): the placement must still be open.
        .mockResolvedValueOnce({ status: 'active' });
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 'own-student',
      });
      mockPrismaService.attachment_logbooks.create.mockResolvedValue({
        id: 'lb1',
      });

      const result = await service.createLogbookEntry(studentOwner, {
        ...input,
        supervisor_comments: 'forged by student',
      });

      expect(result.id).toBe('lb1');
      // R101: a student-only caller cannot self-forge the supervisor sign-off —
      // supervisor_comments is stripped to undefined on the create.
      expect(mockPrismaService.attachment_logbooks.create).toHaveBeenCalledWith(
        {
          data: expect.objectContaining({ supervisor_comments: undefined }),
        },
      );
      // ownership resolved against the caller's profile_id, tenant-scoped.
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'own-student',
          profile_id: 'auth-student-1',
          tenant_id: 't1',
        },
        select: { id: true },
      });
    });
  });
});
