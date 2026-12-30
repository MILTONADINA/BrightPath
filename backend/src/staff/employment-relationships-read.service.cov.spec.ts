import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import { loadScopedEmployment } from './employment-relationships.helper';
import { partitionDelegate } from './employment-relationships-partition.helper';

jest.mock('./employment-relationships.helper', () => ({
  employmentNotFound: () =>
    Object.assign(new Error('not found'), { status: 404 }),
  isoDateString: (value: Date | null) =>
    value ? value.toISOString().slice(0, 10) : null,
  loadScopedEmployment: jest.fn(),
  writeEmploymentAudit: jest.fn(async () => undefined),
}));
jest.mock('./employment-relationships-partition.helper', () => ({
  heldPartitions: jest.fn(() => ['assignment']),
  PARTITION_ROW_SELECT: { id: true },
  partitionDelegate: jest.fn(),
}));
jest.mock('../common/graph-employment-relationships-policy-helper', () => ({
  projectEmployment: jest.fn((view: unknown) => ({ projected: view })),
}));

const scope = { tenantWide: false, organizationIds: ['org-1'] };

describe('EmploymentRelationshipsReadService', () => {
  const findMany = jest.fn();
  const tx = {
    staff: { findFirst: jest.fn() },
    hr_employments: {
      findMany: jest.fn().mockResolvedValue([{ id: 'emp-1' }]),
    },
  };
  const prisma = {
    hr_staff_assignments: { findMany: jest.fn().mockResolvedValue([]) },
    hr_employments: { findMany: jest.fn() },
    staff: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) =>
      fn(tx),
    ),
  };
  const encryption = { decrypt: jest.fn(() => '{"ok":true}') };
  const service = new EmploymentRelationshipsReadService(
    prisma as never,
    encryption as never,
  );

  it('projects one employment and a page cursor', async () => {
    (loadScopedEmployment as jest.Mock).mockResolvedValue({
      id: 'emp-1',
      organization_id: 'org-1',
      status: 'active',
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null,
    });
    const one = await service.findOne('tenant-a', scope, 'emp-1', ['hr']);
    expect(one).toMatchObject({
      projected: { id: 'emp-1', effective_to: null },
    });
    prisma.hr_employments.findMany.mockResolvedValue([
      {
        id: 'emp-2',
        organization_id: 'org-1',
        status: 'active',
        effective_from: new Date('2026-02-01T00:00:00Z'),
        effective_to: null,
      },
      {
        id: 'emp-1',
        organization_id: 'org-1',
        status: 'active',
        effective_from: new Date('2026-01-01T00:00:00Z'),
        effective_to: null,
      },
    ]);
    const page = await service.list(
      'tenant-a',
      scope,
      { limit: 1, after: 'emp-0' },
      ['hr'],
    );
    expect(page.meta).toMatchObject({
      hasMore: true,
      nextCursor: 'emp-2',
      limit: 1,
    });
  });

  it('reads a partition and refuses a missing staff row', async () => {
    tx.staff.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.readPartition(
        'tenant-a',
        scope,
        'st-1',
        'compensation' as never,
        'payroll',
        'actor-1',
      ),
    ).rejects.toThrow('not found');
    tx.staff.findFirst.mockResolvedValue({
      id: 'st-1',
      organization_id: 'org-1',
    });
    findMany.mockResolvedValue([
      {
        id: 'row-1',
        employment_id: 'emp-1',
        classification: 'pay',
        payload_ciphertext: 'cipher',
      },
    ]);
    (partitionDelegate as jest.Mock).mockReturnValue({ findMany });
    const result = await service.readPartition(
      'tenant-a',
      scope,
      'st-1',
      'compensation' as never,
      'payroll',
      'actor-1',
    );
    expect(result.data[0].payload).toEqual({ ok: true });
    expect(encryption.decrypt).toHaveBeenCalledWith('cipher');
  });
});
