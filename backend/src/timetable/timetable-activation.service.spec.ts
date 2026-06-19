import { Test, TestingModule } from '@nestjs/testing';
import { TimetableActivationService } from './timetable-activation.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TimetableActivationService', () => {
  let service: TimetableActivationService;

  const mockPrismaService: any = {
    timetables: {
      updateMany: jest.fn(),
      update: jest.fn(),
    },
    // Run the activation transaction callback against the same mock client so
    // the deactivate-all + activate-one writes land on the timetables mock.
    $transaction: jest.fn((fn: any) => fn(mockPrismaService)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TimetableActivationService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<TimetableActivationService>(
      TimetableActivationService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  // R17-04-sib: exactly one timetables row per tenant may be is_active=true.
  it('atomically deactivates every active timetable then activates the target', async () => {
    mockPrismaService.timetables.updateMany.mockResolvedValue({ count: 2 });
    mockPrismaService.timetables.update.mockResolvedValue({
      id: 'tt-1',
      is_active: true,
      tenant_id: 'tenant-1',
    });

    const result = await service.setActive('tt-1', 'tenant-1');

    expect(result.is_active).toBe(true);
    // The whole transition runs inside ONE $transaction so a throw mid-way can
    // never leave the tenant with zero active timetables.
    expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    expect(mockPrismaService.timetables.updateMany).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', is_active: true },
      data: { is_active: false },
    });
    expect(mockPrismaService.timetables.update).toHaveBeenCalledWith({
      where: { id: 'tt-1' },
      data: expect.objectContaining({ is_active: true }),
    });
  });

  // The deactivate runs first; it must be re-scoped by tenant_id (never a bare
  // id) so one tenant's activation cannot clear another tenant's active flag.
  it('scopes the deactivate-all step by tenant_id', async () => {
    mockPrismaService.timetables.updateMany.mockResolvedValue({ count: 0 });
    mockPrismaService.timetables.update.mockResolvedValue({ id: 'tt-9' });

    await service.setActive('tt-9', 'tenant-9');

    expect(mockPrismaService.timetables.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 'tenant-9' }),
      }),
    );
  });

  // If the activate-one write throws after the deactivate, the transaction
  // rejects as a unit — the caller sees the error, no half-committed state leaks.
  it('rejects (rolls back) when the activate-one write fails mid-transition', async () => {
    mockPrismaService.timetables.updateMany.mockResolvedValue({ count: 1 });
    mockPrismaService.timetables.update.mockRejectedValue(
      new Error('row vanished'),
    );

    await expect(service.setActive('tt-x', 'tenant-1')).rejects.toThrow(
      'row vanished',
    );
    expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
  });
});
