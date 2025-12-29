import { Test, TestingModule } from '@nestjs/testing';
import { QueuesService } from './queues.service';

describe('QueuesService', () => {
  let service: QueuesService;

  const mockBullQueue = {
    add: jest.fn(),
    process: jest.fn(),
    getJob: jest.fn(),
    getJobs: jest.fn(),
    getJobCounts: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueuesService,
        {
          provide: 'BullQueue_email',
          useValue: mockBullQueue,
        },
        {
          provide: 'BullQueue_sms',
          useValue: mockBullQueue,
        },
        {
          provide: 'BullQueue_export',
          useValue: mockBullQueue,
        },
      ],
    }).compile();

    service = module.get<QueuesService>(QueuesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('addEmailJob', () => {
    it('should add an email job to the queue', async () => {
      const emailJob = {
        to: 'test@example.com',
        subject: 'Test Email',
        body: 'Email content',
      };

      mockBullQueue.add.mockResolvedValue({ id: '1', data: emailJob });

      const result = await service.addEmailJob(emailJob);

      expect(result.id).toBe('1');
      expect(mockBullQueue.add).toHaveBeenCalledWith(
        'send-email',
        emailJob,
        expect.any(Object),
      );
    });
  });

  describe('addSmsJob', () => {
    it('should add an SMS job to the queue', async () => {
      const smsJob = {
        phone: '+254712345678',
        message: 'Test SMS',
      };

      mockBullQueue.add.mockResolvedValue({ id: '2', data: smsJob });

      const result = await service.addSmsJob(smsJob);

      expect(result.id).toBe('2');
    });
  });

  describe('addExportJob', () => {
    it('should add an export job to the queue', async () => {
      const exportJob = {
        tenantId: 'tenant-123',
        type: 'students',
        format: 'csv',
      };

      mockBullQueue.add.mockResolvedValue({ id: '3', data: exportJob });

      const result = await service.addExportJob(exportJob);

      expect(result.id).toBe('3');
    });
  });

  describe('getJobStatus', () => {
    it('should return job status', async () => {
      mockBullQueue.getJob.mockResolvedValue({
        id: '1',
        getState: jest.fn().mockResolvedValue('completed'),
        progress: jest.fn().mockReturnValue(100),
      });

      const status = await service.getJobStatus('email', '1');

      expect(status.state).toBe('completed');
      expect(status.progress).toBe(100);
    });
  });

  describe('getQueueStats', () => {
    it('should return queue statistics', async () => {
      mockBullQueue.getJobCounts.mockResolvedValue({
        waiting: 5,
        active: 2,
        completed: 100,
        failed: 3,
      });

      const stats = await service.getQueueStats('email');

      expect(stats.waiting).toBe(5);
      expect(stats.completed).toBe(100);
    });
  });

  describe('retryFailedJobs', () => {
    it('should retry failed jobs', async () => {
      const failedJobs = [
        { retry: jest.fn().mockResolvedValue(true) },
        { retry: jest.fn().mockResolvedValue(true) },
      ];

      mockBullQueue.getJobs.mockResolvedValue(failedJobs);

      const result = await service.retryFailedJobs('email');

      expect(result.retriedCount).toBe(2);
    });
  });
});
