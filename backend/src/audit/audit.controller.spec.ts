import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CreateAuditLogDto } from './dto/create-audit-log.dto';

describe('AuditController', () => {
  let controller: AuditController;

  const mockAuditService = {
    record: jest.fn().mockResolvedValue({ id: 'audit-1' }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuditController],
      providers: [{ provide: AuditService, useValue: mockAuditService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AuditController>(AuditController);
  });

  afterEach(() => jest.clearAllMocks());

  const mockReq = (user?: Record<string, unknown>) =>
    ({
      user: user ?? { sub: 'user-1', tenant_id: 'tenant-1' },
      ip: '10.0.0.1',
      headers: { 'user-agent': 'jest' },
    }) as any;

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('records an audit entry, mapping entity_* to resource_* and metadata to changes', async () => {
    const dto: CreateAuditLogDto = {
      action: 'void_invoice',
      entity_type: 'invoice',
      entity_id: '11111111-1111-1111-1111-111111111111',
      metadata: { reason: 'duplicate' },
    };

    await controller.create(dto, mockReq());

    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-1',
        userId: 'user-1',
        action: 'void_invoice',
        resourceType: 'invoice',
        resourceId: '11111111-1111-1111-1111-111111111111',
        changes: { reason: 'duplicate' },
      }),
    );
  });

  it('refuses (401) a caller with a tenant but no actor, before recording', async () => {
    await expect(
      controller.create(
        { action: 'x' } as unknown as CreateAuditLogDto,
        mockReq({ tenant_id: 'tenant-1' }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(mockAuditService.record).not.toHaveBeenCalled();
  });

  it('derives tenant_id from the JWT and never trusts a body-supplied tenant', async () => {
    const dto = {
      action: 'suspend_school',
      // A forged tenant_id in the body must be ignored entirely.
      tenant_id: 'attacker-tenant',
    } as unknown as CreateAuditLogDto;

    await controller.create(
      dto,
      mockReq({ sub: 'u9', tenant_id: 'real-tenant' }),
    );

    const arg = mockAuditService.record.mock.calls[0][0];
    expect(arg.tenantId).toBe('real-tenant');
    expect(arg.tenantId).not.toBe('attacker-tenant');
  });
});
