import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationService } from './communication.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CommunicationService', () => {
  let service: CommunicationService;

  const mockPrismaService = {
    message: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    announcement: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    emailLog: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
    smsLog: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<CommunicationService>(CommunicationService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendMessage', () => {
    it('should send a direct message', async () => {
      const messageDto = {
        fromUserId: 'user-1',
        toUserId: 'user-2',
        subject: 'Hello',
        body: 'Test message',
      };

      mockPrismaService.message.create.mockResolvedValue({
        id: '1',
        ...messageDto,
        sentAt: new Date(),
      });

      const result = await service.sendMessage(messageDto);

      expect(result.subject).toBe('Hello');
    });
  });

  describe('getUserMessages', () => {
    it('should return messages for a user', async () => {
      const mockMessages = [
        { id: '1', subject: 'Message 1', isRead: false },
        { id: '2', subject: 'Message 2', isRead: true },
      ];

      mockPrismaService.message.findMany.mockResolvedValue(mockMessages);

      const result = await service.getUserMessages('user-123');

      expect(result).toHaveLength(2);
    });
  });

  describe('createAnnouncement', () => {
    it('should create a school-wide announcement', async () => {
      const announcementDto = {
        tenantId: 'tenant-123',
        title: 'School Closure',
        content: 'School will be closed tomorrow',
        targetAudience: ['all'],
      };

      mockPrismaService.announcement.create.mockResolvedValue({
        id: '1',
        ...announcementDto,
      });

      const result = await service.createAnnouncement(announcementDto);

      expect(result.title).toBe('School Closure');
    });
  });

  describe('sendBulkEmail', () => {
    it('should send email to multiple recipients', async () => {
      const emailDto = {
        recipients: ['user-1', 'user-2', 'user-3'],
        subject: 'Newsletter',
        body: 'Monthly newsletter content',
      };

      mockPrismaService.emailLog.create.mockResolvedValue({
        id: '1',
        status: 'sent',
      });

      const result = await service.sendBulkEmail(emailDto);

      expect(result.sentCount).toBe(3);
    });
  });

  describe('sendSms', () => {
    it('should send SMS notification', async () => {
      const smsDto = {
        phoneNumber: '+254712345678',
        message: 'Your child was absent today',
      };

      mockPrismaService.smsLog.create.mockResolvedValue({
        id: '1',
        status: 'delivered',
      });

      const result = await service.sendSms(smsDto);

      expect(result.status).toBe('delivered');
    });
  });

  describe('getEmailLogs', () => {
    it('should return email delivery logs', async () => {
      const mockLogs = [
        { id: '1', status: 'delivered', sentAt: new Date() },
        { id: '2', status: 'bounced', sentAt: new Date() },
      ];

      mockPrismaService.emailLog.findMany.mockResolvedValue(mockLogs);

      const logs = await service.getEmailLogs('tenant-123');

      expect(logs).toHaveLength(2);
    });
  });
});
