import { Test, TestingModule } from '@nestjs/testing';
import { TvetUnitInstructorController } from './tvet-unit-instructor.controller';
import { TvetUnitInstructorService } from './tvet-unit-instructor.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('TvetUnitInstructorController', () => {
  let controller: TvetUnitInstructorController;
  const service = { assign: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TvetUnitInstructorController],
      providers: [{ provide: TvetUnitInstructorService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TvetUnitInstructorController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates assign with the dto and JWT subject', async () => {
    service.assign.mockResolvedValue({ id: 'a1' });
    const req: any = { user: { sub: 'u1', tenant_id: 't1' } };
    const dto = { unitId: 'unit1', instructorId: 'inst1' };

    const result = await controller.assign(dto as any, req);

    expect(service.assign).toHaveBeenCalledWith(dto, 'u1', {
      organizationScope: { tenantWide: false, organizationIds: [] },
    });
    expect(result).toEqual({ id: 'a1' });
  });

  it('passes empty user id when JWT user absent', async () => {
    service.assign.mockResolvedValue({});
    await controller.assign(
      { unitId: 'unit1', instructorId: 'inst1' } as any,
      {} as any,
    );
    expect(service.assign).toHaveBeenCalledWith(
      { unitId: 'unit1', instructorId: 'inst1' },
      '',
      { organizationScope: { tenantWide: false, organizationIds: [] } },
    );
  });
});
