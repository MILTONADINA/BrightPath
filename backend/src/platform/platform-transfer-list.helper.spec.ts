import { listPlatformTransferRequests } from './platform-transfer-list.helper';

const transfer = (id: string, status = 'pending') => ({
  id,
  tenant_id: 'tenant-pagination-tag',
  from_principal_id: `from-${id}`,
  to_principal_id: `to-${id}`,
  reason: `reason-${id}`,
  effective_date: new Date('2026-09-01'),
  status,
  approved_by: null,
  approved_at: null,
  created_at: new Date('2026-08-17T10:00:00Z'),
  tenants: { name: `tenant-name-${id}` },
  users_principal_transfer_requests_from_principal_idTousers: {
    email: `from-${id}@tag.test`,
  },
  users_principal_transfer_requests_to_principal_idTousers: {
    email: `to-${id}@tag.test`,
  },
});

describe('listPlatformTransferRequests', () => {
  const prisma = {
    principal_transfer_requests: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    profiles: { findMany: jest.fn() },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findMany.mockResolvedValue([]);
  });

  it('returns a stable continuation instead of silently dropping row 101', async () => {
    const rows = Array.from({ length: 101 }, (_, index) =>
      transfer(`pending-${String(index + 1).padStart(3, '0')}`),
    );
    prisma.principal_transfer_requests.findMany.mockResolvedValue(rows);
    prisma.principal_transfer_requests.count.mockResolvedValue(101);

    const page = await listPlatformTransferRequests(
      prisma as any,
      100,
      undefined,
      'pending',
    );

    expect(page.data).not.toHaveLength(0);
    expect(page.data).toHaveLength(100);
    expect(page.data[0].id).toBe('pending-001');
    expect(page.data[99].id).toBe('pending-100');
    expect(page.meta).toMatchObject({ total: 101, hasMore: true, limit: 100 });
    expect(page.meta.nextCursor).toEqual(expect.any(String));
    expect(prisma.principal_transfer_requests.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'pending' },
        omit: { school_id: true },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 101,
      }),
    );
  });

  it('preserves reviewed history as a separately filtered page', async () => {
    prisma.principal_transfer_requests.findMany.mockResolvedValue([
      transfer('approved-history-tag', 'approved'),
    ]);
    prisma.principal_transfer_requests.count.mockResolvedValue(1);

    const page = await listPlatformTransferRequests(
      prisma as any,
      25,
      undefined,
      'reviewed',
    );

    expect(page.data).not.toHaveLength(0);
    expect(page.data[0].id).toBe('approved-history-tag');
    expect(page.meta.hasMore).toBe(false);
    expect(
      prisma.principal_transfer_requests.findMany.mock.calls[0][0].where,
    ).toEqual({ status: { in: ['approved', 'rejected', 'scheduled'] } });
  });
});
