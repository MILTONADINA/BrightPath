import { Test, TestingModule } from '@nestjs/testing';
import { StaffHomeroomController } from './staff-homeroom.controller';
import { StaffHomeroomService } from './staff-homeroom.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('StaffHomeroomController', () => {
  let controller: StaffHomeroomController;
  const service = { isHomeroomTeacher: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StaffHomeroomController],
      providers: [{ provide: StaffHomeroomService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(StaffHomeroomController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates with the caller sub, target id, and classId', async () => {
    service.isHomeroomTeacher.mockResolvedValue({ isHomeroomTeacher: true });
    const authorizedRoleRows = [
      { role: 'teacher', organization_id: 'organization-1' },
    ];
    const req = { user: { sub: 'caller-1' }, authorizedRoleRows } as any;
    expect(
      await controller.isHomeroomTeacher('staff-9', 'class-3', req),
    ).toEqual({ isHomeroomTeacher: true });
    expect(service.isHomeroomTeacher).toHaveBeenCalledWith(
      'caller-1',
      'staff-9',
      'class-3',
      authorizedRoleRows,
    );
  });
});
