import { callerMayReadFile, FileReadSubject } from './file-read-authz.helper';

/**
 * INV-AUTHZ-029: a file read needs a current relationship, never role rank.
 * Every rule of the closed relationship catalogue has a positive and a
 * negative case here; the service spec covers the 404 wrapping.
 */
describe('callerMayReadFile', () => {
  const tenantId = 'tenant-1';
  const file = (over: Partial<FileReadSubject> = {}): FileReadSubject => ({
    id: 'file-1',
    category: 'document',
    entity_type: null,
    entity_id: null,
    uploaded_by: 'uploader-1',
    ...over,
  });

  function prismaMock() {
    return {
      students: { findFirst: jest.fn().mockResolvedValue(null) },
      guardians: { findFirst: jest.fn().mockResolvedValue(null) },
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      conversation_messages: { findFirst: jest.fn().mockResolvedValue(null) },
    };
  }

  it('denies an anonymous caller or a missing tenant before any lookup', async () => {
    const prisma = prismaMock();
    await expect(
      callerMayReadFile(
        prisma as never,
        tenantId,
        { userId: '', roles: ['owner'] },
        file(),
      ),
    ).resolves.toBe(false);
    await expect(
      callerMayReadFile(
        prisma as never,
        '',
        { userId: 'uploader-1', roles: [] },
        file(),
      ),
    ).resolves.toBe(false);
    expect(prisma.conversation_messages.findFirst).not.toHaveBeenCalled();
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('allows the uploader of any category without a further lookup', async () => {
    const prisma = prismaMock();
    await expect(
      callerMayReadFile(
        prisma as never,
        tenantId,
        { userId: 'uploader-1', roles: [] },
        file({ category: 'avatar' }),
      ),
    ).resolves.toBe(true);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('never treats a null uploaded_by as owned by anyone', async () => {
    await expect(
      callerMayReadFile(
        prismaMock() as never,
        tenantId,
        { userId: 'someone', roles: ['owner'] },
        file({ uploaded_by: null }),
      ),
    ).resolves.toBe(false);
  });

  it('denies a tenant OWNER an unrelated document — role rank is not a relationship', async () => {
    await expect(
      callerMayReadFile(
        prismaMock() as never,
        tenantId,
        { userId: 'owner-9', roles: ['owner', 'admin'] },
        file(),
      ),
    ).resolves.toBe(false);
  });

  describe('chat_attachment', () => {
    it('allows an active participant of the conversation carrying the file', async () => {
      const prisma = prismaMock();
      prisma.conversation_messages.findFirst.mockResolvedValue({ id: 'm1' });
      await expect(
        callerMayReadFile(
          prisma as never,
          tenantId,
          { userId: 'recipient-2', roles: ['parent'] },
          file({ category: 'chat_attachment' }),
        ),
      ).resolves.toBe(true);
      expect(prisma.conversation_messages.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: tenantId,
          attachments: { path: ['fileId'], equals: 'file-1' },
          conversations: {
            conversation_participants: {
              some: {
                user_id: 'recipient-2',
                tenant_id: tenantId,
                left_at: null,
              },
            },
          },
        },
        select: { id: true },
      });
    });

    it('denies a non-participant teacher even though staff outrank parents', async () => {
      const prisma = prismaMock();
      await expect(
        callerMayReadFile(
          prisma as never,
          tenantId,
          { userId: 'teacher-9', roles: ['teacher'] },
          file({ category: 'chat_attachment' }),
        ),
      ).resolves.toBe(false);
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('entity_type = student', () => {
    const studentFile = () =>
      file({ entity_type: 'student', entity_id: 'stu-1' });

    it('denies a caller with no roles', async () => {
      const prisma = prismaMock();
      await expect(
        callerMayReadFile(
          prisma as never,
          tenantId,
          { userId: 'x', roles: [] },
          studentFile(),
        ),
      ).resolves.toBe(false);
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('allows a STUDENT reading a file attached to their own record', async () => {
      const prisma = prismaMock();
      prisma.students.findFirst.mockResolvedValueOnce({ id: 'stu-1' });
      await expect(
        callerMayReadFile(
          prisma as never,
          tenantId,
          { userId: 'student-1', roles: ['student'] },
          studentFile(),
        ),
      ).resolves.toBe(true);
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    });

    it('allows a PARENT linked as guardian and denies an unlinked parent', async () => {
      const prisma = prismaMock();
      prisma.guardians.findFirst.mockResolvedValueOnce({ id: 'g1' });
      await expect(
        callerMayReadFile(
          prisma as never,
          tenantId,
          { userId: 'parent-7', roles: ['parent'] },
          studentFile(),
        ),
      ).resolves.toBe(true);
      await expect(
        callerMayReadFile(
          prisma as never,
          tenantId,
          { userId: 'parent-8', roles: ['parent'] },
          studentFile(),
        ),
      ).resolves.toBe(false);
      // an end-user-only caller never reaches the school-scope path
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    });

    it('allows staff whose role row covers the student school', async () => {
      const prisma = prismaMock();
      prisma.students.findFirst.mockResolvedValueOnce({
        organization_id: 'school-A',
      });
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'teacher', organization_id: 'school-A' },
      ]);
      await expect(
        callerMayReadFile(
          prisma as never,
          tenantId,
          { userId: 'teacher-9', roles: ['teacher'] },
          studentFile(),
        ),
      ).resolves.toBe(true);
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'stu-1', tenant_id: tenantId },
        select: { organization_id: true },
      });
    });

    it('allows a tenant-wide role row and denies a row scoped to another school', async () => {
      const prisma = prismaMock();
      prisma.students.findFirst.mockResolvedValue({
        organization_id: 'school-A',
      });
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'admin', organization_id: null },
      ]);
      await expect(
        callerMayReadFile(
          prisma as never,
          tenantId,
          { userId: 'admin-1', roles: ['admin'] },
          studentFile(),
        ),
      ).resolves.toBe(true);
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'principal', organization_id: 'school-B' },
      ]);
      await expect(
        callerMayReadFile(
          prisma as never,
          tenantId,
          { userId: 'principal-B', roles: ['principal'] },
          studentFile(),
        ),
      ).resolves.toBe(false);
    });

    it('denies staff when the student is not in this tenant', async () => {
      const prisma = prismaMock();
      await expect(
        callerMayReadFile(
          prisma as never,
          tenantId,
          { userId: 'teacher-9', roles: ['teacher'] },
          studentFile(),
        ),
      ).resolves.toBe(false);
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    });

    it('falls through from a failed guardian link to the staff scope for mixed roles', async () => {
      const prisma = prismaMock();
      prisma.students.findFirst
        .mockResolvedValueOnce(null) // not the student themselves
        .mockResolvedValueOnce({ organization_id: 'school-A' });
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'teacher', organization_id: 'school-A' },
      ]);
      await expect(
        callerMayReadFile(
          prisma as never,
          tenantId,
          { userId: 'teacher-parent', roles: ['parent', 'teacher'] },
          studentFile(),
        ),
      ).resolves.toBe(true);
    });
  });

  it('denies every other entity type to a non-uploader', async () => {
    const prisma = prismaMock();
    await expect(
      callerMayReadFile(
        prisma as never,
        tenantId,
        { userId: 'admin-1', roles: ['admin'] },
        file({ entity_type: 'course', entity_id: 'course-1' }),
      ),
    ).resolves.toBe(false);
    await expect(
      callerMayReadFile(
        prisma as never,
        tenantId,
        { userId: 'admin-1', roles: ['admin'] },
        file({ entity_type: 'student', entity_id: null }),
      ),
    ).resolves.toBe(false);
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });
});
