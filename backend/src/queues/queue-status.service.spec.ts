import { Test, TestingModule } from '@nestjs/testing';
import { QueueStatusService } from './queue-status.service';
import { PrismaService } from '../prisma/prisma.service';

describe('QueueStatusService', () => {
  let service: QueueStatusService;

  const count = jest.fn();
  const findMany = jest.fn();
  const mockPrisma = { job_queue: { count, findMany } };

  const failures = [
    {
      id: 'job-1',
      queue: 'report',
      name: 'generate-report-card',
      attempts: 3,
      last_error: 'pdf engine down',
      updated_at: new Date('2026-06-11T00:00:00Z'),
    },
  ];

  beforeEach(async () => {
    jest.clearAllMocks();
    // pending, processing, failed counts in Promise.all order
    count
      .mockResolvedValueOnce(5)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1);
    findMany.mockResolvedValue(failures);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueueStatusService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<QueueStatusService>(QueueStatusService);
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  it('returns pending/processing/failed counts + recent failures', async () => {
    const result = await service.getStatus('tenant-1');
    expect(result).toEqual({
      pending: 5,
      processing: 2,
      failed: 1,
      recentFailures: failures,
    });
  });

  it('scopes every query by tenant_id when a tenant is given', async () => {
    await service.getStatus('tenant-1');
    for (const call of count.mock.calls) {
      expect(call[0].where).toEqual(
        expect.objectContaining({ tenant_id: 'tenant-1' }),
      );
    }
    expect(findMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ tenant_id: 'tenant-1', status: 'failed' }),
    );
  });

  it('omits tenant scoping for platform-level callers', async () => {
    await service.getStatus(undefined);
    for (const call of count.mock.calls) {
      expect(call[0].where).not.toHaveProperty('tenant_id');
    }
    expect(findMany.mock.calls[0][0].where).not.toHaveProperty('tenant_id');
  });

  it('clamps the failure limit to [1, 100]', async () => {
    await service.getStatus('tenant-1', 500);
    expect(findMany.mock.calls[0][0].take).toBe(100);

    jest.clearAllMocks();
    count.mockResolvedValue(0);
    findMany.mockResolvedValue([]);
    await service.getStatus('tenant-1', 0);
    expect(findMany.mock.calls[0][0].take).toBe(1);
  });
});
