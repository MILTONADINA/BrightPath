import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalHodController } from './principal-hod.controller';
import { PrincipalService } from './principal.service';
import { PrincipalHodService } from './principal-hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrincipalAssignHodDto } from './dto/assign-hod.dto';

describe('PrincipalHodController', () => {
  let controller: PrincipalHodController;

  const mockPrincipal = {
    resolveTenantId: jest.fn().mockResolvedValue('tenant-1'),
  };
  const mockHod = {
    assignHod: jest.fn().mockResolvedValue({ id: 'ha1' }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PrincipalHodController],
      providers: [
        { provide: PrincipalService, useValue: mockPrincipal },
        { provide: PrincipalHodService, useValue: mockHod },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<PrincipalHodController>(PrincipalHodController);
  });

  afterEach(() => jest.clearAllMocks());

  const dto: PrincipalAssignHodDto = {
    department_id: '11111111-1111-1111-1111-111111111111',
    hod_id: '22222222-2222-2222-2222-222222222222',
    reason: 'audit tool',
  };

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('resolves the tenant from the JWT and delegates to the service', async () => {
    const organizationScope = {
      tenantWide: false,
      organizationIds: ['school-1'],
    };
    const req = {
      user: { sub: 'u1', tenant_id: 'tenant-1' },
      organizationScope,
    } as any;
    await controller.assignHod(dto, req);

    expect(mockPrincipal.resolveTenantId).toHaveBeenCalledWith(
      'tenant-1',
      'u1',
    );
    expect(mockHod.assignHod).toHaveBeenCalledWith(
      'tenant-1',
      dto.department_id,
      dto.hod_id,
      'u1',
      organizationScope,
      'audit tool',
    );
  });

  it('never passes a body-supplied tenant to the service', async () => {
    mockPrincipal.resolveTenantId.mockResolvedValueOnce('real-tenant');
    const forged = {
      ...dto,
      tenant_id: 'attacker',
    } as unknown as PrincipalAssignHodDto;
    const req = {
      user: { sub: 'u2', tenant_id: 'real-tenant' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as any;

    await controller.assignHod(forged, req);
    expect(mockHod.assignHod.mock.calls[0][0]).toBe('real-tenant');
  });
});
