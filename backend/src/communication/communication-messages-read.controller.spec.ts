import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationMessagesReadController } from './communication-messages-read.controller';
import { CommunicationService } from './communication.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedRequest } from '../types/express';

describe('CommunicationMessagesReadController', () => {
  let controller: CommunicationMessagesReadController;

  const mockCommunicationService = {
    getMessages: jest.fn(),
    getMessage: jest.fn(),
  };

  const mockReq = (
    overrides: Partial<{ tenant_id: string; sub: string; userId: string }> = {},
  ) =>
    ({
      user: {
        tenant_id: 'tenant-1',
        sub: 'user-1',
        userId: 'user-1',
        ...overrides,
      },
    }) as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationMessagesReadController],
      providers: [
        { provide: CommunicationService, useValue: mockCommunicationService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<CommunicationMessagesReadController>(
      CommunicationMessagesReadController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getMessages', () => {
    it('should call service with tenant_id, userId, query, and pagination defaults', async () => {
      mockCommunicationService.getMessages.mockResolvedValue({
        data: [],
        total: 0,
      });
      const query = { type: 'direct' } as any;
      const result = await controller.getMessages(mockReq(), query);
      expect(mockCommunicationService.getMessages).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        query,
        1,
        25,
      );
      expect(result).toEqual({ data: [], total: 0 });
    });

    it('should read page/limit off the single merged query DTO', async () => {
      await controller.getMessages(mockReq(), {
        status: 'unread',
        page: 3,
        limit: 50,
      } as any);
      expect(mockCommunicationService.getMessages).toHaveBeenCalledWith(
        'tenant-1',
        'user-1',
        expect.objectContaining({ status: 'unread' }),
        3,
        50,
      );
    });

    it('should fall back to userId when sub is missing', async () => {
      const req = {
        user: { tenant_id: 'tenant-1', userId: 'uid-1' },
      } as unknown as AuthenticatedRequest;
      await controller.getMessages(req, {} as any);
      expect(mockCommunicationService.getMessages).toHaveBeenCalledWith(
        'tenant-1',
        'uid-1',
        expect.anything(),
        1,
        25,
      );
    });

    it('should fall back to empty strings when tenant_id/sub/userId absent', async () => {
      const req = { user: {} } as unknown as AuthenticatedRequest;
      await controller.getMessages(req, {} as any);
      expect(mockCommunicationService.getMessages).toHaveBeenCalledWith(
        '',
        '',
        expect.anything(),
        1,
        25,
      );
    });
  });

  describe('getMessage', () => {
    it('should call service with id, tenant_id, and userId', async () => {
      mockCommunicationService.getMessage.mockResolvedValue({ id: 'm1' });
      const result = await controller.getMessage(mockReq(), 'm1');
      expect(mockCommunicationService.getMessage).toHaveBeenCalledWith(
        'm1',
        'tenant-1',
        'user-1',
      );
      expect(result).toEqual({ id: 'm1' });
    });

    it('should prefer sub over userId', async () => {
      const req = {
        user: { tenant_id: 'tenant-1', sub: 'sub-id', userId: 'uid-id' },
      } as unknown as AuthenticatedRequest;
      await controller.getMessage(req, 'm1');
      expect(mockCommunicationService.getMessage).toHaveBeenCalledWith(
        'm1',
        'tenant-1',
        'sub-id',
      );
    });

    it('should fall back to userId when sub is missing', async () => {
      const req = {
        user: { tenant_id: 'tenant-1', userId: 'uid-2' },
      } as unknown as AuthenticatedRequest;
      await controller.getMessage(req, 'm2');
      expect(mockCommunicationService.getMessage).toHaveBeenCalledWith(
        'm2',
        'tenant-1',
        'uid-2',
      );
    });

    it('should fall back to empty strings when tenant_id/sub/userId absent', async () => {
      const req = { user: {} } as unknown as AuthenticatedRequest;
      await controller.getMessage(req, 'm3');
      expect(mockCommunicationService.getMessage).toHaveBeenCalledWith(
        'm3',
        '',
        '',
      );
    });
  });
});
