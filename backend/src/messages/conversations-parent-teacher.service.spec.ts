import { staffedAt } from '../teacher/teaching-assignee.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { ConversationsParentTeacherService } from './conversations-parent-teacher.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ConversationsParentTeacherService', () => {
  let service: ConversationsParentTeacherService;
  let prisma: {
    profiles: { findUnique: jest.Mock; findMany: jest.Mock };
    user_roles: { findMany: jest.Mock };
    conversations: { findMany: jest.Mock; updateMany: jest.Mock };
    conversation_participants: { findFirst: jest.Mock; findMany: jest.Mock };
    comm_user_blocks: { findMany: jest.Mock };
    comm_moderation_restrictions: { findMany: jest.Mock };
    comm_message_reports: { findMany: jest.Mock };
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't-1' }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      conversations: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      conversation_participants: {
        findFirst: jest.fn().mockResolvedValue({ id: 'participant-1' }),
        // FR-001 visibility: no other counterparts by default.
        findMany: jest.fn().mockResolvedValue([]),
      },
      // FR-001 hidden counterparts: no active block in either direction.
      comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
      // FR-006: nothing is restricted or restored here.
      comm_moderation_restrictions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      comm_message_reports: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([{ unread: 0 }]),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    staffedAt(prisma, 'school-a');
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationsParentTeacherService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ConversationsParentTeacherService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('listParentTeacher', () => {
    it('returns persisted generic direct threads instead of a fabricated empty list', async () => {
      prisma.conversations.findMany.mockResolvedValueOnce([
        {
          id: 'conv-1',
          tenant_id: 't-1',
          created_by: 'parent-1',
          title: 'Progress',
          is_archived: false,
          last_message_at: new Date('2026-08-01T12:00:00.000Z'),
          created_at: new Date('2026-08-01T11:00:00.000Z'),
          conversation_participants: [
            { user_id: 'u-1' },
            { user_id: 'teacher-1' },
          ],
          conversation_messages: [{ id: 'message-1' }],
        },
      ]);
      const res = await service.listParentTeacher('u-1');
      expect(res).toEqual([
        expect.objectContaining({
          id: 'conv-1',
          parent_id: 'parent-1',
          teacher_id: 'teacher-1',
          status: 'open',
          last_message: { id: 'message-1' },
        }),
      ]);
      expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'u-1' },
        select: { tenant_id: true },
      });
    });

    it('throws when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      await expect(service.listParentTeacher('u-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('throws when the profile has a null tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: null });
      await expect(service.listParentTeacher('u-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  describe('unreadCount', () => {
    it('returns the persisted unread count for the active participant', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([{ unread: 7 }]);
      const res = await service.unreadCount('u-1');
      expect(res).toEqual({ count: 7 });
      expect(prisma.$queryRaw).toHaveBeenCalled();
    });

    it('throws when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      await expect(service.unreadCount('u-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  describe('availableTeachers', () => {
    it('returns only assigned educators for a parent role in its own school', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'parent', organization_id: 'school-a' },
      ]);
      prisma.$queryRaw.mockResolvedValueOnce([
        {
          id: 'teacher-1',
          full_name: 'Jane Teacher',
          organization_id: 'school-a',
        },
      ]);

      const res = await service.availableTeachers('u-1');

      expect(res).toEqual([
        { id: 'teacher-1', first_name: 'Jane', last_name: 'Teacher' },
      ]);
      const sql = prisma.$queryRaw.mock.calls[0][0] as {
        strings: string[];
        values: unknown[];
      };
      const text = sql.strings.join(' ');
      expect(text).toContain('JOIN student_guardians');
      expect(text).toContain('JOIN student_enrollments');
      expect(text).toContain("('teacher', 'class_teacher')");
      expect(text).toContain(
        'role_row.organization_id = candidate.organization_id',
      );
      expect(sql.values).toContain('school-a');
    });

    it('treats CLASS_TEACHER as a teacher and returns assigned class guardians', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'class_teacher', organization_id: 'school-a' },
      ]);
      prisma.$queryRaw.mockResolvedValueOnce([
        { id: 'parent-1', full_name: 'Pat Parent' },
      ]);

      const res = await service.availableTeachers('u-1');

      expect(res).toEqual([
        { id: 'parent-1', first_name: 'Pat', last_name: 'Parent' },
      ]);
      const text = (
        prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      ).strings.join(' ');
      expect(text).toContain('WITH actor_staff');
      expect(text).toContain('FROM timetable_entries');
      expect(text).toContain('FROM class_subjects');
      expect(text).toContain("LOWER(BTRIM(role_row.role)) = 'parent'");
    });

    it('derives TEACHER co-teaching sections from every supported live assignment source', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'teacher', organization_id: 'school-a' },
      ]);
      prisma.$queryRaw.mockResolvedValueOnce([
        { id: 'parent-1', full_name: 'Pat Parent' },
      ]);

      await expect(service.availableTeachers('u-1')).resolves.toEqual([
        { id: 'parent-1', first_name: 'Pat', last_name: 'Parent' },
      ]);
      const sql = prisma.$queryRaw.mock.calls[0][0] as {
        strings: string[];
        values: unknown[];
      };
      const text = sql.strings.join(' ');
      expect(text).toContain('FROM timetable_entries');
      expect(text).toContain('FROM class_subjects');
      expect(text).toContain('FROM subject_assignments');
      expect(text).toContain('FROM staff_subject_assignments');
      expect(sql.values).toContain('school-a');
    });

    it('keeps mixed PARENT@B and TEACHER@A scopes paired to their branches', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'teacher', organization_id: 'school-a' },
        { role: 'parent', organization_id: 'school-b' },
      ]);
      prisma.$queryRaw
        .mockResolvedValueOnce([
          {
            id: 'teacher-b',
            full_name: 'Teacher B',
            organization_id: 'school-b',
          },
        ])
        .mockResolvedValueOnce([{ id: 'parent-a', full_name: 'Parent A' }]);

      const res = await service.availableTeachers('u-1');

      expect(res.map((recipient) => recipient.id).sort()).toEqual([
        'parent-a',
        'teacher-b',
      ]);
      const parentSql = prisma.$queryRaw.mock.calls[0][0] as {
        values: unknown[];
      };
      const teacherSql = prisma.$queryRaw.mock.calls[1][0] as {
        values: unknown[];
      };
      expect(parentSql.values).toContain('school-b');
      expect(parentSql.values).not.toContain('school-a');
      expect(teacherSql.values).toContain('school-a');
      expect(teacherSql.values).not.toContain('school-b');
    });

    it('derives an HOD directory through live department subject assignments', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'hod', organization_id: 'school-a' },
      ]);
      prisma.$queryRaw.mockResolvedValueOnce([
        { id: 'parent-1', full_name: 'Parent One' },
      ]);

      await expect(service.availableTeachers('u-1')).resolves.toHaveLength(1);
      const sql = prisma.$queryRaw.mock.calls[0][0] as {
        strings: string[];
        values: unknown[];
      };
      const text = sql.strings.join(' ');
      expect(text).toContain('FROM hod_assignments');
      expect(text).toContain('JOIN departments');
      expect(text).toContain('department.organization_id');
      expect(sql.values).toContain('school-a');
    });

    it('preserves a NULL-scoped parent while retaining exact child links', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'parent', organization_id: null },
      ]);
      prisma.$queryRaw.mockResolvedValueOnce([]);

      await expect(service.availableTeachers('u-1')).resolves.toEqual([]);
      const sql = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] };
      const text = sql.strings.join(' ');
      expect(text).not.toContain('child.organization_id IN');
      expect(text).not.toContain('AND FALSE');
    });

    it('returns a legitimate empty directory for a role with no relationship workflow', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'student', organization_id: 'school-a' },
      ]);

      await expect(service.availableTeachers('u-1')).resolves.toEqual([]);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('de-duplicates mixed relationships and returns the existing name-only contract', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'parent', organization_id: 'school-a' },
        { role: 'teacher', organization_id: 'school-a' },
      ]);
      prisma.$queryRaw
        .mockResolvedValueOnce([{ id: 'same-1', full_name: 'Same Person' }])
        .mockResolvedValueOnce([{ id: 'same-1', full_name: 'Same Person' }]);

      const res = await service.availableTeachers('u-1');

      expect(res).toEqual([
        { id: 'same-1', first_name: 'Same', last_name: 'Person' },
      ]);
      expect(res[0]).not.toHaveProperty('email');
    });

    it('throws when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      await expect(service.availableTeachers('u-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('markRead / closeConversation', () => {
    it('advances the requested active participant read watermark', async () => {
      await expect(service.markRead('u-1', 'conv-1')).resolves.toEqual({
        success: true,
      });
      expect(prisma.conversation_participants.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't-1',
          conversation_id: 'conv-1',
          user_id: 'u-1',
          left_at: null,
        },
        select: { id: true },
      });
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });

    it('archives exactly the requested active-participant conversation', async () => {
      await expect(service.closeConversation('u-1', 'conv-1')).resolves.toEqual(
        {
          success: true,
        },
      );
      expect(prisma.conversations.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'conv-1',
          tenant_id: 't-1',
          conversation_participants: {
            some: { tenant_id: 't-1', user_id: 'u-1', left_at: null },
          },
        },
        data: { is_archived: true, updated_at: expect.any(Date) },
      });
    });

    it('throws on close when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.closeConversation('u-1', 'conv-1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('never fabricates close success for a non-participant or foreign row', async () => {
      prisma.conversations.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(
        service.closeConversation('u-1', 'foreign-conv'),
      ).rejects.toThrow('Conversation not found');
    });
  });
});
