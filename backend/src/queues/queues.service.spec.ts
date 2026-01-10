import { Test, TestingModule } from '@nestjs/testing';
import { QueueService } from './queue.service';
import { getQueueToken } from '@nestjs/bullmq';
import { QUEUE_NAMES } from './queue.constants';

describe('QueueService', () => {
  let service: QueueService;

  const mockQueue = {
    add: jest.fn().mockResolvedValue({ id: '1' }),
    getWaitingCount: jest.fn().mockResolvedValue(0),
    getActiveCount: jest.fn().mockResolvedValue(0),
    getCompletedCount: jest.fn().mockResolvedValue(0),
    getFailedCount: jest.fn().mockResolvedValue(0),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueueService,
        {
          provide: getQueueToken(QUEUE_NAMES.EMAIL),
          useValue: mockQueue,
        },
        {
          provide: getQueueToken(QUEUE_NAMES.REPORT),
          useValue: mockQueue,
        },
        {
          provide: getQueueToken(QUEUE_NAMES.SMS),
          useValue: mockQueue,
        },
        {
          provide: getQueueToken(QUEUE_NAMES.IMPORT),
          useValue: mockQueue,
        },
      ],
    }).compile();

    service = module.get<QueueService>(QueueService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendEmail', () => {
    it('should add an email job to the queue', async () => {
      const emailData = {
        to: 'test@example.com',
        subject: 'Test',
        template: 'test',
        context: {},
        tenantId: 'tenant-1',
      };

      const result = await service.sendEmail(emailData);

      expect(result).toBeDefined();
      expect(mockQueue.add).toHaveBeenCalled();
    });
  });
});
