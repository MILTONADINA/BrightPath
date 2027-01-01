import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SyncOperationController (FR-008)', () => {
  let controller: SyncOperationController;

  const mockOperations = { submit: jest.fn() };
  const mockBatch = { submitBatch: jest.fn() };
  const mockStatus = { status: jest.fn() };

  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    userRoles: ['teacher'],
  } as any;
  const mockReqNoTenant = {
    user: { sub: 'user-1', tenant_id: undefined },
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SyncOperationController],
      providers: [
        { provide: SyncOperationService, useValue: mockOperations },
        { provide: SyncOperationBatchService, useValue: mockBatch },
        { provide: SyncOperationStatusService, useValue: mockStatus },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SyncOperationController>(SyncOperationController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('keeps authentication and role guards wired on the operation route', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      SyncOperationController,
    );

    expect(guards).toEqual(expect.arrayContaining([SupabaseGuard, RolesGuard]));
  });

  it('caps submit at 120 writes/min/client', () => {
    const limit = Reflect.getMetadata(
      'THROTTLER:LIMITlong',
      SyncOperationController.prototype.submit,
    );
    const ttl = Reflect.getMetadata(
      'THROTTLER:TTLlong',
      SyncOperationController.prototype.submit,
    );
    expect(limit).toBe(120);
    expect(ttl).toBe(60000);
  });

  it('forwards the body with server-derived user, tenant and roles', async () => {
    const dto = { operation_id: 'attendance_records.upsert' } as any;
    mockOperations.submit.mockResolvedValue({ success: true, id: 'rec-1' });

    const result = await controller.submit(mockReq, dto);

    expect(result).toEqual({ success: true, id: 'rec-1' });
    expect(mockOperations.submit).toHaveBeenCalledWith(
      dto,
      'user-1',
      'tenant-1',
      ['teacher'],
      undefined,
      undefined,
      undefined,
    );
  });

  it('throws BadRequestException when tenant_id is missing (before the service)', async () => {
    await expect(
      controller.submit(mockReqNoTenant, {} as any),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(mockOperations.submit).not.toHaveBeenCalled();
  });

  it('FR-012 forwards a batch with server-derived user, tenant and roles', async () => {
    const items = [{ intent_id: 'intent-batch-route-01' }] as any[];
    mockBatch.submitBatch.mockResolvedValue([
      { intent_id: 'intent-batch-route-01', status: 'COMMITTED' },
    ]);

    const result = await controller.submitBatch(mockReq, { items } as any);

    expect(result).toEqual([
      { intent_id: 'intent-batch-route-01', status: 'COMMITTED' },
    ]);
    expect(mockBatch.submitBatch).toHaveBeenCalledWith(
      items,
      'user-1',
      'tenant-1',
      ['teacher'],
      expect.any(Function),
      expect.any(Function),
    );
  });

  it('FR-012 refuses a batch without tenant context before the batch service', async () => {
    await expect(
      controller.submitBatch(mockReqNoTenant, { items: [] } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(mockBatch.submitBatch).not.toHaveBeenCalled();
  });

  it('propagates service errors (no swallowing into a success envelope)', async () => {
    mockOperations.submit.mockRejectedValue(new Error('DB error'));

    await expect(controller.submit(mockReq, {} as any)).rejects.toThrow(
      'DB error',
    );
  });
  it('FR-012: GET status passes the server-derived principal and tenant, never a body value', async () => {
    mockStatus.status.mockResolvedValue({
      intent_id: 'i',
      status: 'COMMITTED',
    });

    await controller.status(mockReq, {
      intentId: '33333333-3333-4333-8333-333333333333',
    });

    expect(mockStatus.status).toHaveBeenCalledWith(
      '33333333-3333-4333-8333-333333333333',
      'tenant-1',
      'user-1',
    );
  });

  it('FR-012: GET status refuses a request without tenant context before the service', () => {
    expect(() =>
      controller.status(mockReqNoTenant, {
        intentId: '33333333-3333-4333-8333-333333333333',
      }),
    ).toThrow(BadRequestException);
    expect(mockStatus.status).not.toHaveBeenCalled();
  });
});
