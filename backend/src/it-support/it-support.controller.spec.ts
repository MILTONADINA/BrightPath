import { Test, TestingModule } from '@nestjs/testing';
import { ItSupportController } from './it-support.controller';
import { ItSupportService } from './it-support.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ItSupportController', () => {
  let controller: ItSupportController;
  let service: typeof mockService;

  const mockService = {
    getStats: jest.fn(),
    findTickets: jest.fn(),
    createTicket: jest.fn(),
    updateTicketStatus: jest.fn(),
    findDevices: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ItSupportController],
      providers: [{ provide: ItSupportService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ItSupportController>(ItSupportController);
    service = mockService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET endpoints', () => {
    it('should return stats scoped by tenant', async () => {
      const req: any = { user: { tenant_id: 't1' } };
      service.getStats.mockResolvedValue({ open: 5 });
      expect(await controller.getStats(req)).toEqual({ open: 5 });
    });

    it('should return tickets', async () => {
      const req: any = { user: { tenant_id: 't1' } };
      service.findTickets.mockResolvedValue([]);
      expect(await controller.findTickets(req)).toEqual([]);
    });

    it('should return devices', async () => {
      const req: any = { user: { tenant_id: 't1' } };
      service.findDevices.mockResolvedValue([]);
      expect(await controller.findDevices(req)).toEqual([]);
    });
  });

  describe('POST/PATCH endpoints', () => {
    it('should create a ticket', async () => {
      const req: any = { user: { tenant_id: 't1', sub: 'u1' } };
      service.createTicket.mockResolvedValue({ id: 'tk1' });
      const result = await controller.createTicket({ title: 'Issue' } as any, req);
      expect(result).toEqual({ id: 'tk1' });
    });

    it('should update ticket status', async () => {
      const req: any = { user: { tenant_id: 't1' } };
      service.updateTicketStatus.mockResolvedValue({ success: true });
      const result = await controller.updateTicketStatus('tk1', { status: 'resolved' } as any, req);
      expect(result).toEqual({ success: true });
    });
  });
});
