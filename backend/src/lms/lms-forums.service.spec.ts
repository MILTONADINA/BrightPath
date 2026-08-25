import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { LmsForumsService } from './lms-forums.service';

describe('LmsForumsService', () => {
  let service: LmsForumsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    courses: { findFirst: jest.Mock };
    course_offerings: { findFirst: jest.Mock };
    subjects: { findFirst: jest.Mock };
    classes: { findFirst: jest.Mock };
    $queryRaw: jest.Mock;
  };

  const D = new Date('2026-01-02T03:04:05.000Z');
  const AUTHOR_ROWS = [{ role: 'teacher', organization_id: null }];
  const STUDENT_ROWS = [{ role: 'student', organization_id: null }];

  beforeEach(() => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      courses: { findFirst: jest.fn().mockResolvedValue({ id: 'course-1' }) },
      course_offerings: { findFirst: jest.fn() },
      subjects: { findFirst: jest.fn() },
      classes: { findFirst: jest.fn() },
      $queryRaw: jest.fn(),
    };
    service = new LmsForumsService(prisma as any);
  });

  const tenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  const noTenant = () => prisma.profiles.findUnique.mockResolvedValue(null);

  /** Flatten the interpolated values of every tagged-template call. */
  const allValues = () =>
    prisma.$queryRaw.mock.calls.flatMap((c) => c.slice(1));

  describe('createForum', () => {
    const forumRow = {
      id: 'f1',
      tenant_id: 't1',
      course_id: null,
      subject_id: null,
      class_id: null,
      title: 'Week 1',
      description: null,
      created_by: 'u1',
      is_locked: false,
      created_at: D,
      updated_at: D,
    };

    it('returns null when the user has no tenant (never writes)', async () => {
      noTenant();
      const out = await service.createForum('u1', { title: 'X' } as any);
      expect(out).toBeNull();
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('inserts tenant-scoped and maps the row with ISO dates', async () => {
      tenant();
      prisma.$queryRaw.mockResolvedValueOnce([forumRow]);
      const out = await service.createForum(
        'u1',
        { title: 'Week 1' } as any,
        AUTHOR_ROWS,
      );
      expect(out).toEqual({
        ...forumRow,
        created_at: '2026-01-02T03:04:05.000Z',
        updated_at: '2026-01-02T03:04:05.000Z',
      });
      // tenant_id and created_by come from the JWT, not the client
      expect(allValues()).toEqual(expect.arrayContaining(['t1', 'u1']));
    });

    it('rejects a course reference outside the caller tenant before insert', async () => {
      tenant();
      prisma.courses.findFirst.mockResolvedValueOnce(null);
      prisma.$queryRaw.mockResolvedValueOnce([forumRow]);

      await expect(
        service.createForum(
          'u1',
          {
            title: 'Foreign course',
            course_id: 'course-foreign',
          } as any,
          AUTHOR_ROWS,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });
  });

  describe('createPost', () => {
    const postRow = {
      id: 'p1',
      tenant_id: 't1',
      forum_id: 'forum-1',
      parent_post_id: null,
      author_id: 'u1',
      content: 'hi',
      attachments: null,
      is_pinned: false,
      created_at: D,
      updated_at: D,
    };

    it('returns null when the user has no tenant', async () => {
      noTenant();
      const out = await service.createPost(
        'u1',
        'forum-1',
        { content: 'hi' } as any,
        STUDENT_ROWS,
      );
      expect(out).toBeNull();
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('throws NotFound when the forum is not in the tenant', async () => {
      tenant();
      prisma.$queryRaw.mockResolvedValueOnce([]);
      await expect(
        service.createPost(
          'u1',
          'forum-1',
          { content: 'hi' } as any,
          STUDENT_ROWS,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws Forbidden when the forum is locked', async () => {
      tenant();
      prisma.$queryRaw.mockResolvedValueOnce([
        {
          id: 'forum-1',
          is_locked: true,
          course_id: null,
          subject_id: null,
          class_id: null,
        },
      ]);
      await expect(
        service.createPost(
          'u1',
          'forum-1',
          { content: 'hi' } as any,
          STUDENT_ROWS,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('inserts a top-level post and maps the row', async () => {
      tenant();
      prisma.$queryRaw
        .mockResolvedValueOnce([
          {
            id: 'forum-1',
            is_locked: false,
            course_id: null,
            subject_id: null,
            class_id: null,
          },
        ])
        .mockResolvedValueOnce([postRow]);
      const out = await service.createPost(
        'u1',
        'forum-1',
        { content: 'hi' } as any,
        STUDENT_ROWS,
      );
      expect(out).toMatchObject({
        id: 'p1',
        attachments: null,
        is_pinned: false,
        created_at: '2026-01-02T03:04:05.000Z',
      });
      const forumLookupSql = (
        prisma.$queryRaw.mock.calls[0][0] as string[]
      ).join(' ');
      expect(forumLookupSql).toContain('FROM discussion_forums');
      expect(allValues()).toEqual(expect.arrayContaining(['t1', 'u1']));
    });

    it('throws BadRequest when the parent post is not in the forum', async () => {
      tenant();
      prisma.$queryRaw
        .mockResolvedValueOnce([
          {
            id: 'forum-1',
            is_locked: false,
            course_id: null,
            subject_id: null,
            class_id: null,
          },
        ])
        .mockResolvedValueOnce([]);
      await expect(
        service.createPost(
          'u1',
          'forum-1',
          {
            content: 'hi',
            parent_post_id: 'parent-1',
          } as any,
          STUDENT_ROWS,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('serializes attachments and validates the parent reply', async () => {
      tenant();
      prisma.$queryRaw
        .mockResolvedValueOnce([
          {
            id: 'forum-1',
            is_locked: false,
            course_id: null,
            subject_id: null,
            class_id: null,
          },
        ])
        .mockResolvedValueOnce([{ id: 'parent-1' }])
        .mockResolvedValueOnce([{ ...postRow, attachments: { a: 1 } }]);
      const out = await service.createPost(
        'u1',
        'forum-1',
        {
          content: 'reply',
          parent_post_id: 'parent-1',
          attachments: { a: 1 },
        } as any,
        STUDENT_ROWS,
      );
      expect(out?.attachments).toEqual({ a: 1 });
      // attachments are persisted as a JSON string cast to jsonb
      expect(allValues()).toContain('{"a":1}');
    });
  });
});
