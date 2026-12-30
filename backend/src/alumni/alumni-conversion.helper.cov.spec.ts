import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  convertStudentToAlumni,
  createAlumniIdentity,
} from './alumni-conversion.helper';

describe('createAlumniIdentity', () => {
  const scope = { tenantWide: true, organizationIds: [] as string[] };

  it('creates version 1 in the student leaf and refuses a missing leaf', async () => {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'stu-1', organization_id: 'org-test-1' }),
      },
      alumni: {
        create: jest.fn(
          async ({ data }: { data: Record<string, unknown> }) => data,
        ),
      },
    };
    const created = await createAlumniIdentity(
      prisma as never,
      {
        tenant_id: 'tenant-test-1',
        student_id: 'stu-1',
        full_name: 'Ada',
      } as never,
      scope,
    );
    expect(created).toMatchObject({
      organization_id: 'org-test-1',
      identity_version: 1,
      is_contactable: false,
      full_name: 'Ada',
    });
    expect(prisma.students.findFirst.mock.calls[1][0].where).toMatchObject({
      tenant_id: 'tenant-test-1',
      id: 'stu-1',
    });

    prisma.students.findFirst.mockResolvedValue({
      id: 'stu-1',
      organization_id: null,
    });
    await expect(
      createAlumniIdentity(
        prisma as never,
        { tenant_id: 'tenant-test-1', student_id: 'stu-1' } as never,
        scope,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ALUMNI_AGGREGATE_INCOMPLETE });
  });

  it('keeps the leaf predicate when the caller is not tenant-wide', async () => {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'stu-1', organization_id: 'org-test-1' }),
      },
      alumni: { create: jest.fn(async ({ data }: { data: unknown }) => data) },
    };
    await createAlumniIdentity(
      prisma as never,
      { tenant_id: 'tenant-test-1', student_id: 'stu-1' } as never,
      { tenantWide: false, organizationIds: ['org-test-1'] },
    );
    expect(
      prisma.students.findFirst.mock.calls.at(-1)[0].where.organization_id,
    ).toEqual({ in: ['org-test-1'] });
    await expect(
      createAlumniIdentity(
        prisma as never,
        { tenant_id: 't', student_id: 's', degree_obtained: 'BSc' } as never,
        scope,
      ),
    ).rejects.toBeInstanceOf(DomainException);
  });
});

describe('convertStudentToAlumni unique race', () => {
  const scope = { tenantWide: true, organizationIds: [] as string[] };
  const leaf = { id: 'stu-1', organization_id: 'org-test-1' };

  function prismaWith(create: jest.Mock, winner: unknown) {
    return {
      students: { findFirst: jest.fn().mockResolvedValue(leaf) },
      alumni: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(winner),
        create,
      },
    };
  }

  it('replays the identity that won the unique (student) race', async () => {
    const winner = {
      id: 'alum-1',
      tenant_id: 'tenant-test-1',
      student_id: 'stu-1',
      organization_id: 'org-test-1',
      identity_version: 1,
      status: 'ACTIVE',
      full_name: 'Ada',
    };
    const create = jest
      .fn()
      .mockRejectedValue(Object.assign(new Error('unique'), { code: 'P2002' }));
    const prisma = prismaWith(create, winner);
    const result = await convertStudentToAlumni(
      prisma as never,
      'stu-1',
      'tenant-test-1',
      2024,
      scope,
    );
    expect(result).toMatchObject({
      id: 'alum-1',
      replayed: true,
      directory_state: 'PRIVATE',
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organization_id: 'org-test-1',
          is_contactable: false,
          graduation_year: 2024,
        }),
      }),
    );
  });

  it('rethrows a unique violation when no winner row exists', async () => {
    const create = jest
      .fn()
      .mockRejectedValue(Object.assign(new Error('unique'), { code: 'P2002' }));
    const prisma = prismaWith(create, null);
    await expect(
      convertStudentToAlumni(
        prisma as never,
        'stu-1',
        'tenant-test-1',
        2024,
        scope,
      ),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('rethrows a non-unique create failure', async () => {
    const create = jest.fn().mockRejectedValue(new Error('db down'));
    const prisma = prismaWith(create, null);
    await expect(
      convertStudentToAlumni(
        prisma as never,
        'stu-1',
        'tenant-test-1',
        2024,
        scope,
      ),
    ).rejects.toThrow('db down');
  });
});
