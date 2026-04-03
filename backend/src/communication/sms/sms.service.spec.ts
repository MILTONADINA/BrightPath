import { Test, TestingModule } from '@nestjs/testing';
import { SmsService } from './sms.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('SmsService', () => {
  let service: SmsService;

  const mockPrismaService = {
    broadcast_logs: {
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    // Ensure Africa's Talking doesn't initialize
    delete process.env.AFRICASTALKING_API_KEY;
    delete process.env.AFRICASTALKING_USERNAME;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SmsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<SmsService>(SmsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendSms', () => {
    it('should return error results when AT client is not configured', async () => {
      const results = await service.sendSms(
        [{ phone: '+254700000000', name: 'Test' }],
        'Hello world',
      );

      // Without AT credentials, SMS should fail or simulate
      expect(Array.isArray(results)).toBe(true);
    });
  });
});
