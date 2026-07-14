import { Test, TestingModule } from '@nestjs/testing';
import { SmsMessagesController } from './sms-messages.controller';
import { SmsMessagesService } from './sms-messages.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { SmsMessagesQueryDto } from './dto/sms-messages-query.dto';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';

describe('SmsMessagesController', () => {
  let controller: SmsMessagesController;
  const service = {
    messages: jest.fn().mockResolvedValue([]),
    stats: jest.fn().mockResolvedValue({
      total: 0,
      sent: 0,
      delivered: 0,
      failed: 0,
      pending: 0,
    }),
  };
  const req = { user: { sub: 'user-1' } } as AuthenticatedRequest;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SmsMessagesController],
      providers: [{ provide: SmsMessagesService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get<SmsMessagesController>(SmsMessagesController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates messages() with sub + query', async () => {
    const query: SmsMessagesQueryDto = { status: 'sent', limit: 50 };
    await controller.messages(query, req);
    expect(service.messages).toHaveBeenCalledWith('user-1', query);
  });

  it('delegates stats() with sub', async () => {
    await controller.stats(req);
    expect(service.stats).toHaveBeenCalledWith('user-1');
  });
});
