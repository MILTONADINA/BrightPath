import { Test, TestingModule } from '@nestjs/testing';
import { BoardingHostelsController } from './boarding-hostels.controller';
import { BoardingHostelsService } from './boarding-hostels.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('BoardingHostelsController + Service', () => {
  let controller: BoardingHostelsController;
  let service: BoardingHostelsService;
  const schoolAScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  };
  const emptyScope = { tenantWide: false, organizationIds: [] };

  const mockPrisma = {
    university_hostels: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingHostelsController],
      providers: [
        BoardingHostelsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(BoardingHostelsController);
    service = module.get(BoardingHostelsService);
    jest.spyOn(service, 'findAll');
  });

  afterEach(() => jest.clearAllMocks());

  const req = {
    user: { tenant_id: 'tenant-1' },
    organizationScope: schoolAScope,
  } as unknown as Request;

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('lists hostels scoped to the JWT tenant with type/status filters', async () => {
    mockPrisma.university_hostels.findMany.mockResolvedValue([{ id: 'h-1' }]);

    const result = await controller.findAll(req, 'boys', 'active');

    expect(mockPrisma.university_hostels.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-1',
          organization_id: { in: ['school-a'] },
          hostel_type: 'boys',
          is_active: true,
        },
      }),
    );
    expect(service.findAll).toHaveBeenCalledWith(
      'tenant-1',
      { type: 'boys', status: 'active' },
      schoolAScope,
    );
    expect(result).toEqual([{ id: 'h-1' }]);
  });

  it('maps status=inactive to is_active=false', async () => {
    mockPrisma.university_hostels.findMany.mockResolvedValue([]);
    await controller.findAll(req, undefined, 'inactive');
    const arg = mockPrisma.university_hostels.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({
      tenant_id: 'tenant-1',
      organization_id: { in: ['school-a'] },
      is_active: false,
    });
  });

  it('omits filters when none provided', async () => {
    mockPrisma.university_hostels.findMany.mockResolvedValue([]);
    await controller.findAll(req);
    const arg = mockPrisma.university_hostels.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({
      tenant_id: 'tenant-1',
      organization_id: { in: ['school-a'] },
    });
  });

  it('fails closed when RolesGuard did not attach an organization scope', async () => {
    mockPrisma.university_hostels.findMany.mockResolvedValue([]);

    await controller.findAll({ user: { tenant_id: 'tenant-1' } } as never);

    expect(service.findAll).toHaveBeenCalledWith(
      'tenant-1',
      { type: undefined, status: undefined },
      emptyScope,
    );
    expect(mockPrisma.university_hostels.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organization_id: { in: [] } }),
      }),
    );
  });
});
