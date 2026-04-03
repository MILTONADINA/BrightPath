import { Test, TestingModule } from '@nestjs/testing';
import { MessagesService } from './messages.service';
import { PrismaService } from '../prisma/prisma.service';

describe('Communication MessagesService', () => {
  let service: MessagesService;

  const mockPrismaService = {
    messages: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
    },
    message_recipients: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn((fn) => fn(mockPrismaService)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<MessagesService>(MessagesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should throw if sender has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      await expect(
        service.create(
          { subject: 'Hi', body: 'Hello', recipients: [], recipient_type: 'individual' } as any,
          'sender-1',
        ),
      ).rejects.toThrow();
    });
  });
});
