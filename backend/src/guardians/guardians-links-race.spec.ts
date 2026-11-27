import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  createGuardianStudentLink as createLink,
  deleteGuardianStudentLink as deleteLink,
  updateGuardianStudentLink as updateLink,
} from './guardians-links-concurrency.helper';

jest.mock('../common/lock-live-student.helper', () => ({
  lockLiveStudent: jest.fn().mockResolvedValue(undefined),
}));
import { lockLiveStudent } from '../common/lock-live-student.helper';

const scope = { tenantWide: true, organizationIds: [] as string[] };
const createGuardianStudentLink = (p: any, d: any) => createLink(p, d, scope);
const deleteGuardianStudentLink = (p: any, l: string, t: string) =>
  deleteLink(p, l, t, scope);
const updateGuardianStudentLink = (p: any, l: string, t: string, u: any) =>
  updateLink(p, l, t, u, scope);

/** Pre-check (outer) reads and in-transaction (inner) re-reads are scripted separately. */
function fake(script: {
  outer?: Record<string, unknown>;
  inner?: Record<string, unknown>;
}) {
  const outer = {
    students: { findFirst: jest.fn().mockResolvedValue({ id: 's1' }) },
    guardians: { findFirst: jest.fn().mockResolvedValue({ id: 'g1' }) },
    student_guardians: { findFirst: jest.fn().mockResolvedValue(null) },
  } as Record<string, any>;
  const inner = {
    students: { findFirst: jest.fn().mockResolvedValue({ id: 's1' }) },
    guardians: { findFirst: jest.fn().mockResolvedValue({ id: 'g1' }) },
    student_guardians: {
      findFirst: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({ id: 'link' }),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  } as Record<string, any>;
  for (const [k, v] of Object.entries(script.outer ?? {}))
    outer[k].findFirst.mockResolvedValue(v);
  for (const [k, v] of Object.entries(script.inner ?? {}))
    inner[k].findFirst.mockResolvedValue(v);
  outer.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(inner));
  return { prisma: outer as never, inner };
}

const dto = {
  student_id: 's1',
  guardian_id: 'g1',
  tenant_id: 't1',
  relationship: 'mother',
} as never;

describe('createGuardianStudentLink', () => {
  beforeEach(() => jest.clearAllMocks());

  it('refuses a request with no tenant before any read', async () => {
    const { prisma } = fake({});
    await expect(
      createGuardianStudentLink(prisma, {
        ...(dto as object),
        tenant_id: undefined,
      } as never),
    ).rejects.toThrow(ForbiddenException);
    expect((prisma as any).students.findFirst).not.toHaveBeenCalled();
  });

  it('pre-checks student, guardian and duplicate link', async () => {
    await expect(
      createGuardianStudentLink(
        fake({ outer: { students: null } }).prisma,
        dto,
      ),
    ).rejects.toThrow('Student not found');
    await expect(
      createGuardianStudentLink(
        fake({ outer: { guardians: null } }).prisma,
        dto,
      ),
    ).rejects.toThrow('Guardian not found');
    await expect(
      createGuardianStudentLink(
        fake({ outer: { student_guardians: { id: 'x' } } }).prisma,
        dto,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('re-validates under the student lock: a student, guardian or link that changed after the pre-check is refused and nothing is written', async () => {
    const a = fake({ inner: { students: null } });
    await expect(createGuardianStudentLink(a.prisma, dto)).rejects.toThrow(
      'Student not found',
    );
    const b = fake({ inner: { guardians: null } });
    await expect(createGuardianStudentLink(b.prisma, dto)).rejects.toThrow(
      'Guardian not found',
    );
    const c = fake({ inner: { student_guardians: { id: 'raced' } } });
    await expect(createGuardianStudentLink(c.prisma, dto)).rejects.toThrow(
      'already linked',
    );
    for (const f of [a, b, c])
      expect(f.inner.student_guardians.create).not.toHaveBeenCalled();
    expect(lockLiveStudent).toHaveBeenCalledWith(expect.anything(), 's1', 't1');
  });

  it('demotes the previous primary contact in the same transaction, then creates the tenant-bound link', async () => {
    const f = fake({});
    await createGuardianStudentLink(f.prisma, {
      ...(dto as object),
      is_primary_contact: true,
    } as never);
    expect(f.inner.student_guardians.updateMany).toHaveBeenCalledWith({
      where: { student_id: 's1', tenant_id: 't1', is_primary_contact: true },
      data: { is_primary_contact: false },
    });
    expect(
      f.inner.student_guardians.create.mock.calls[0][0].data,
    ).toMatchObject({ tenant_id: 't1', guardian_id: 'g1' });
  });
});

describe('delete/update link races', () => {
  beforeEach(() => jest.clearAllMocks());
  const link = { id: 'l1', student_id: 's1' };

  it('delete: refuses when the link was removed between the pre-check and the lock', async () => {
    const f = fake({
      outer: { student_guardians: link },
      inner: { student_guardians: null },
    });
    await expect(
      deleteGuardianStudentLink(f.prisma, 'l1', 't1'),
    ).rejects.toThrow(NotFoundException);
    expect(f.inner.student_guardians.deleteMany).not.toHaveBeenCalled();
  });

  it('delete: removes only the re-read link, tenant-pinned', async () => {
    const f = fake({
      outer: { student_guardians: link },
      inner: { student_guardians: { id: 'l1' } },
    });
    await deleteGuardianStudentLink(f.prisma, 'l1', 't1');
    expect(f.inner.student_guardians.deleteMany).toHaveBeenCalledWith({
      where: { id: 'l1', tenant_id: 't1' },
    });
  });

  it('update: refuses when the link vanished under the lock', async () => {
    const f = fake({
      outer: { student_guardians: link },
      inner: { student_guardians: null },
    });
    await expect(
      updateGuardianStudentLink(f.prisma, 'l1', 't1', {
        relationship: 'x',
      } as never),
    ).rejects.toThrow('Guardian-student link not found');
  });
});
