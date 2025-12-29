import { Test, TestingModule } from '@nestjs/testing';
import { NotificationsService } from './notifications.service';
import { PrismaService } from '../prisma/prisma.service';

describe('NotificationsService', () => {
  let service: NotificationsService;

  const mockPrismaService = {
    systemNotification: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createNotification', () => {
    it('should create a notification', async () => {
      const notificationDto = {
        userId: 'user-123',
        title: 'New Assignment',
        message: 'You have a new assignment due tomorrow',
        type: 'info',
      };

      mockPrismaService.systemNotification.create.mockResolvedValue({
        id: '1',
        ...notificationDto,
        isRead: false,
      });

      const result = await service.createNotification(notificationDto);

      expect(result.isRead).toBe(false);
    });
  });

  describe('getUserNotifications', () => {
    it('should return all notifications for a user', async () => {
      const mockNotifications = [
        { id: '1', title: 'Notification 1', isRead: false },
        { id: '2', title: 'Notification 2', isRead: true },
      ];

      mockPrismaService.systemNotification.findMany.mockResolvedValue(
        mockNotifications,
      );

      const result = await service.getUserNotifications('user-123');

      expect(result).toHaveLength(2);
    });

    it('should filter unread notifications', async () => {
      const mockNotifications = [
        { id: '1', title: 'Notification 1', isRead: false },
      ];

      mockPrismaService.systemNotification.findMany.mockResolvedValue(
        mockNotifications,
      );

      const result = await service.getUserNotifications('user-123', {
        unreadOnly: true,
      });

      expect(result).toHaveLength(1);
      expect(result[0].isRead).toBe(false);
    });
  });

  describe('markAsRead', () => {
    it('should mark a notification as read', async () => {
      mockPrismaService.systemNotification.update.mockResolvedValue({
        id: '1',
        isRead: true,
      });

      const result = await service.markAsRead('1');

      expect(result.isRead).toBe(true);
    });
  });

  describe('markAllAsRead', () => {
    it('should mark all notifications as read for a user', async () => {
      mockPrismaService.systemNotification.updateMany.mockResolvedValue({
        count: 5,
      });

      const result = await service.markAllAsRead('user-123');

      expect(result.count).toBe(5);
    });
  });

  describe('getUnreadCount', () => {
    it('should return count of unread notifications', async () => {
      const mockNotifications = [
        { id: '1', isRead: false },
        { id: '2', isRead: false },
        { id: '3', isRead: false },
      ];

      mockPrismaService.systemNotification.findMany.mockResolvedValue(
        mockNotifications,
      );

      const count = await service.getUnreadCount('user-123');

      expect(count).toBe(3);
    });
  });

  describe('deleteNotification', () => {
    it('should delete a notification', async () => {
      mockPrismaService.systemNotification.delete.mockResolvedValue({
        id: '1',
      });

      await expect(service.deleteNotification('1')).resolves.not.toThrow();
    });
  });

  describe('sendBulkNotification', () => {
    it('should send notification to multiple users', async () => {
      const bulkDto = {
        userIds: ['user-1', 'user-2', 'user-3'],
        title: 'School Announcement',
        message: 'Important update',
        type: 'announcement',
      };

      mockPrismaService.systemNotification.create.mockResolvedValue({
        id: '1',
      });

      const result = await service.sendBulkNotification(bulkDto);

      expect(result.success).toBe(true);
      expect(result.sentCount).toBe(3);
    });
  });
});
