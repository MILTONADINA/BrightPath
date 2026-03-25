import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { NotificationService } from './notification.service';
import { QueueService } from '../queues/queue.service';
import { RedisService } from '../redis/redis.service';
import { PrismaService } from '../prisma/prisma.service';

describe('NotificationService', () => {
  let service: NotificationService;

  const mockQueueService = {
    sendEmail: jest.fn(),
    sendSMS: jest.fn(),
  };

  const mockRedisService = {
    publish: jest.fn(),
    subscribe: jest.fn(),
  };

  const mockPrismaService = {
    notifications: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    notification_preferences: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    public_users: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        {
          provide: QueueService,
          useValue: mockQueueService,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get<NotificationService>(NotificationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getUserNotifications', () => {
    it('should return notifications for a user', async () => {
      const mockNotifications = [
        {
          id: '1',
          subject: 'Test',
          body: 'Message',
          tenant_id: 't1',
          recipient_id: 'u1',
          created_at: new Date(),
          status: 'sent',
          type: 'info',
          channel: 'push',
        },
      ];
      mockPrismaService.notifications.findMany.mockResolvedValue(
        mockNotifications,
      );

      const result = await service.getUserNotifications('user-1');

      expect(result).toHaveLength(1);
    });
  });
});
