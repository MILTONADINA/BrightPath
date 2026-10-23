import {
  assertConfirmBindingAllowed,
  assertMayBindStudentEntity,
} from './file-entity-binding-authz.helper';
import { FileBindingType } from './file-binding.helper';
import { FilesService } from './files.service';

/**
 * INV-AUTHZ-029: a caller-supplied `entity_type = 'student'` grants guardians
 * and in-scope staff read access, so confirm must refuse a binding the
 * uploader does not themselves hold.
 */
describe('assertMayBindStudentEntity', () => {
  const stu = '22222222-2222-4222-8222-222222222222';

  function prismaMock() {
    return {
      students: { findFirst: jest.fn().mockResolvedValue(null) },
      guardians: { findFirst: jest.fn().mockResolvedValue(null) },
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      conversation_messages: { findFirst: jest.fn().mockResolvedValue(null) },
    };
  }

  it('ignores entity types that grant no read access', async () => {
    const prisma = prismaMock();
    await expect(
      assertMayBindStudentEntity(
        prisma as never,
        't1',
        { userId: 'u1', roles: ['teacher'] },
        'document',
        stu,
      ),
    ).resolves.toBeUndefined();
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a student binding with no entity id', async () => {
    await expect(
      assertMayBindStudentEntity(
        prismaMock() as never,
        't1',
        { userId: 'u1', roles: ['teacher'] },
        'student',
        undefined,
      ),
    ).rejects.toThrow('may not attach');
  });

  it('refuses a student binding the caller has no relationship to', async () => {
    const prisma = prismaMock();
    await expect(
      assertMayBindStudentEntity(
        prisma as never,
        't1',
        { userId: 'u1', roles: ['teacher'] },
        'student',
        stu,
      ),
    ).rejects.toThrow('may not attach');
    expect(prisma.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: stu, tenant_id: 't1' }),
      }),
    );
  });

  it('refuses a caller with no roles', async () => {
    await expect(
      assertMayBindStudentEntity(
        prismaMock() as never,
        't1',
        { userId: 'u1', roles: [] },
        'student',
        stu,
      ),
    ).rejects.toThrow('may not attach');
  });

  it('FilesService.confirmUpload refuses before touching storage', async () => {
    const prisma = prismaMock();
    const storage = { confirmUpload: jest.fn() };
    const service = new FilesService(
      prisma as never,
      storage as never,
      {} as never,
      {} as never,
    );
    await expect(
      service.confirmUpload(
        {
          path: 't1/document/2026/x.pdf',
          category: 'document',
          entityType: 'student',
          entityId: stu,
        } as never,
        't1',
        'u1',
        'x.pdf',
        'application/pdf',
        1,
        ['teacher'],
      ),
    ).rejects.toThrow('may not attach');
    expect(storage.confirmUpload).not.toHaveBeenCalled();
  });

  describe('staff scope comes only from the staff role rows', () => {
    function scopedPrisma(
      rows: Array<{ role: string; organization_id: string | null }>,
    ) {
      const prisma = prismaMock();
      // The own-record probe (profile_id filter) finds nothing; the school
      // lookup finds the student at school B.
      prisma.students.findFirst = jest
        .fn()
        .mockImplementation(async (args: { where: { profile_id?: string } }) =>
          args.where.profile_id ? null : { organization_id: 'school-b' },
        );
      prisma.user_roles.findMany = jest.fn().mockResolvedValue(rows);
      return prisma;
    }

    it('allows a staff uploader whose staff row covers the student school', async () => {
      const prisma = scopedPrisma([
        { role: 'teacher', organization_id: 'school-b' },
      ]);
      await expect(
        assertMayBindStudentEntity(
          prisma as never,
          't1',
          { userId: 'u1', roles: ['teacher'] },
          'student',
          stu,
        ),
      ).resolves.toBeUndefined();
    });

    it('allows a tenant-wide staff row', async () => {
      const prisma = scopedPrisma([{ role: 'teacher', organization_id: null }]);
      await expect(
        assertMayBindStudentEntity(
          prisma as never,
          't1',
          { userId: 'u1', roles: ['teacher'] },
          'student',
          stu,
        ),
      ).resolves.toBeUndefined();
    });

    it('refuses staff at school A who is only a student at school B', async () => {
      const prisma = scopedPrisma([
        { role: 'teacher', organization_id: 'school-a' },
        { role: 'student', organization_id: 'school-b' },
      ]);
      await expect(
        assertMayBindStudentEntity(
          prisma as never,
          't1',
          { userId: 'u1', roles: ['teacher', 'student'] },
          'student',
          stu,
        ),
      ).rejects.toThrow('may not attach');
    });
  });
});

describe('assertConfirmBindingAllowed', () => {
  const id = '22222222-2222-4222-8222-222222222222';

  it('allows no label, and a plain label with an id', () => {
    expect(() =>
      assertConfirmBindingAllowed(undefined, undefined),
    ).not.toThrow();
    expect(() => assertConfirmBindingAllowed('student', id)).not.toThrow();
    expect(() => assertConfirmBindingAllowed('homework', id)).not.toThrow();
  });

  it.each(Object.values(FileBindingType))(
    'refuses the server-owned binding type %s',
    (type) => {
      expect(() => assertConfirmBindingAllowed(type, id)).toThrow(
        /bound by the owning resource/,
      );
    },
  );

  it('refuses half a pair in either direction', () => {
    expect(() => assertConfirmBindingAllowed('student', undefined)).toThrow(
      /together/,
    );
    expect(() => assertConfirmBindingAllowed(undefined, id)).toThrow(
      /together/,
    );
  });
});
