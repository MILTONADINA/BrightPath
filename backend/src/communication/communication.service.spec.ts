import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationService } from './communication.service';
import { MessagesService } from './messages.service';
import { AnnouncementsService } from './announcements.service';
import { NotificationService } from '../notifications/notification.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CommunicationService', () => {
  let service: CommunicationService;

  const mockMessagesService = {
    findAll: jest.fn(),
    create: jest.fn(),
    markAsRead: jest.fn(),
  };

  const mockAnnouncementsService = {
    findAll: jest.fn(),
    create: jest.fn(),
  };

  const mockNotificationService = {
    send: jest.fn(),
    sendEmail: jest.fn(),
    sendSms: jest.fn(),
  };

  const mockPrismaService = {
    messages: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    announcements: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationService,
        {
          provide: MessagesService,
          useValue: mockMessagesService,
        },
        {
          provide: AnnouncementsService,
          useValue: mockAnnouncementsService,
        },
        {
          provide: NotificationService,
          useValue: mockNotificationService,
        },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<CommunicationService>(CommunicationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getMessages', () => {
    it('should return messages for a user', async () => {
      const mockMessages = [
        { id: '1', subject: 'Message 1' },
        { id: '2', subject: 'Message 2' },
      ];
      mockMessagesService.findAll.mockResolvedValue(mockMessages);

      const result = await service.getMessages('tenant-1', 'user-1');

      expect(result).toHaveLength(2);
      expect(mockMessagesService.findAll).toHaveBeenCalled();
    });
  });
});
