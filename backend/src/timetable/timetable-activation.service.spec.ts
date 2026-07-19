import { Test, TestingModule } from '@nestjs/testing';
import { TimetableActivationService } from './timetable-activation.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TimetableActivationService', () => {
  let service: TimetableActivationService;

  const mockPrismaService: any = {
    timetables: {
      updateMany: jest.fn(),
      update: jest.fn(),
      findFirstOrThrow: jest.fn(),
    },
    // The single-active transition is now ONE atomic UPDATE (Finding[9]),
    // executed via $executeRaw rather than a deactivate-all + activate-one pair.
    $executeRaw: jest.fn(),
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
  it('activates the target and returns the activated row', async () => {
    mockPrismaService.$executeRaw.mockResolvedValue(2);
    mockPrismaService.timetables.findFirstOrThrow.mockResolvedValue({
      id: 'tt-1',
      is_active: true,
      tenant_id: 'tenant-1',
    });

    const result = await service.setActive('tt-1', 'tenant-1');

    expect(result.is_active).toBe(true);
    expect(mockPrismaService.timetables.findFirstOrThrow).toHaveBeenCalledWith({
      where: { id: 'tt-1', tenant_id: 'tenant-1' },
    });
  });

  // Finding[9] locking test: the single-active transition must be ONE atomic
  // UPDATE (via $executeRaw), NOT a two-step deactivate-all + activate-one
  // read-modify-write. Two concurrent activations of DIFFERENT rows under the
  // old pair would each commit (they lock no common row) leaving BOTH active;
  // a single `is_active = (id = target)` UPDATE over all tenant rows makes
  // exactly-one-active atomic. Assert the single statement, no updateMany pair.
  it('sets exactly one active via a SINGLE atomic UPDATE, not a deactivate+activate pair', async () => {
    mockPrismaService.$executeRaw.mockResolvedValue(3);
    mockPrismaService.timetables.findFirstOrThrow.mockResolvedValue({
      id: 'tt-5',
      is_active: true,
    });

    await service.setActive('tt-5', 'tenant-5');

    // ONE atomic UPDATE — a $executeRaw tagged-template call carrying the
    // target id and tenant_id, race-free without any isolation-level or index.
    expect(mockPrismaService.$executeRaw).toHaveBeenCalledTimes(1);
    const [strings, targetId, tenantId] =
      mockPrismaService.$executeRaw.mock.calls[0];
    expect(strings.join('')).toMatch(/UPDATE timetables/i);
    expect(strings.join('')).toMatch(/is_active = \(id =/i);
    expect(targetId).toBe('tt-5');
    expect(tenantId).toBe('tenant-5');
    // The racy two-step read-modify-write must be gone.
    expect(mockPrismaService.timetables.updateMany).not.toHaveBeenCalled();
    expect(mockPrismaService.timetables.update).not.toHaveBeenCalled();
  });

  // If the target row is gone, findFirstOrThrow surfaces the error to the caller.
  it('rejects when the activated row cannot be read back', async () => {
    mockPrismaService.$executeRaw.mockResolvedValue(0);
    mockPrismaService.timetables.findFirstOrThrow.mockRejectedValue(
      new Error('row vanished'),
    );

    await expect(service.setActive('tt-x', 'tenant-1')).rejects.toThrow(
      'row vanished',
    );
  });
});
