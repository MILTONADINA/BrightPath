import {
  loadAllParentPhones,
  loadScopedGuardianPhones,
} from './sms-recipient-materialization.helper';
import { dropExplicitSmsOptOuts } from './sms-consent.helper';

jest.mock('./sms-consent.helper', () => ({
  dropExplicitSmsOptOuts: jest.fn(async (_p, _t, entries) =>
    entries.map(({ userId: _u, ...rest }: { userId: unknown }) => rest),
  ),
}));

const TENANT = 't-1';
const intent = { kind: 'broadcast' } as never;
const guardian = (n: number) => ({
  id: `g${String(n).padStart(5, '0')}`,
  user_id: `u${n}`,
  phone_primary: `+2547${String(n).padStart(8, '0')}`,
  first_name: 'First',
  last_name: `L${n}`,
});

describe('loadAllParentPhones', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reads only opted-in guardians of the tenant, ordered, and maps name and phone', async () => {
    const prisma = {
      guardians: { findMany: jest.fn().mockResolvedValue([guardian(1)]) },
    };
    const out = await loadAllParentPhones(prisma as never, TENANT, intent);
    expect(out).toEqual([
      { phone: guardian(1).phone_primary, name: 'First L1' },
    ]);
    expect(prisma.guardians.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, sms_opt_in: true },
        orderBy: { id: 'asc' },
        take: 500,
      }),
    );
    expect(dropExplicitSmsOptOuts).toHaveBeenCalledWith(
      prisma,
      TENANT,
      [expect.objectContaining({ userId: 'u1' })],
      intent,
    );
  });

  it('pages by id keyset until a short page and keeps every row', async () => {
    const full = Array.from({ length: 500 }, (_, i) => guardian(i + 1));
    const prisma = {
      guardians: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce(full)
          .mockResolvedValueOnce([guardian(501)]),
      },
    };
    const out = await loadAllParentPhones(prisma as never, TENANT, intent);
    expect(out).toHaveLength(501);
    expect(prisma.guardians.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          sms_opt_in: true,
          id: { gt: full[499].id },
        },
      }),
    );
  });

  it('refuses an audience beyond the materialization limit instead of truncating', async () => {
    const full = Array.from({ length: 500 }, (_, i) => guardian(i + 1));
    const prisma = {
      guardians: { findMany: jest.fn().mockResolvedValue(full) },
    };
    await expect(
      loadAllParentPhones(prisma as never, TENANT, intent),
    ).rejects.toBeDefined();
    expect(dropExplicitSmsOptOuts).not.toHaveBeenCalled();
  });
});

describe('loadScopedGuardianPhones', () => {
  beforeEach(() => jest.clearAllMocks());
  const link = (id: string, over: Record<string, unknown> = {}) => ({
    id,
    guardians: {
      user_id: 'u1',
      phone_primary: '+254700000001',
      first_name: 'A',
      last_name: 'B',
      sms_opt_in: true,
      ...over,
    },
  });
  const where = { tenant_id: TENANT, class_section_id: 'cs' } as never;

  it('returns nothing, without reading guardians, when the scope has no learners', async () => {
    const prisma = {
      student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
      student_guardians: { findMany: jest.fn() },
    };
    expect(
      await loadScopedGuardianPhones(prisma as never, TENANT, where, intent),
    ).toEqual([]);
    expect(prisma.student_guardians.findMany).not.toHaveBeenCalled();
  });

  it('reads opted-in guardians of the enrolled learners in the tenant and dedupes by phone', async () => {
    const prisma = {
      student_enrollments: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'e1', student_id: 's1' },
          { id: 'e2', student_id: 's2' },
        ]),
      },
      student_guardians: {
        findMany: jest.fn().mockResolvedValue([
          link('l1'),
          link('l2'), // same guardian linked to a second learner
          link('l3', { sms_opt_in: false, phone_primary: '+254700000002' }),
          { id: 'l4', guardians: null },
        ]),
      },
    };
    const out = await loadScopedGuardianPhones(
      prisma as never,
      TENANT,
      where,
      intent,
    );
    expect(out).toEqual([{ phone: '+254700000001', name: 'A B' }]);
    expect(prisma.student_guardians.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          student_id: { in: ['s1', 's2'] },
          guardians: { is: { tenant_id: TENANT, sms_opt_in: true } },
        },
      }),
    );
  });

  it('pages enrolments and guardian links by keyset', async () => {
    const enrolments = Array.from({ length: 500 }, (_, i) => ({
      id: `e${String(i).padStart(4, '0')}`,
      student_id: `s${i}`,
    }));
    const links = Array.from({ length: 500 }, (_, i) =>
      link(`l${String(i).padStart(4, '0')}`, { phone_primary: `+25470${i}` }),
    );
    const prisma = {
      student_enrollments: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce(enrolments)
          .mockResolvedValueOnce([]),
      },
      student_guardians: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce(links)
          .mockResolvedValueOnce([]),
      },
    };
    const out = await loadScopedGuardianPhones(
      prisma as never,
      TENANT,
      where,
      intent,
    );
    expect(out).toHaveLength(500);
    expect(prisma.student_enrollments.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { ...(where as object), id: { gt: 'e0499' } },
      }),
    );
    expect(prisma.student_guardians.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { gt: 'l0499' } }),
      }),
    );
  });
});
