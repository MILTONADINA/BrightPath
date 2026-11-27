import { Test, TestingModule } from '@nestjs/testing';
import { StudentsEnrollOpsController } from './students-enroll-ops.controller';
import { StudentsEnrollOpsService } from './students-enroll-ops.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('StudentsEnrollOpsController', () => {
  let controller: StudentsEnrollOpsController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      importRecord: jest.fn(),
      assignToClass: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentsEnrollOpsController],
      providers: [{ provide: StudentsEnrollOpsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(StudentsEnrollOpsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('importRecord forwards dto and sub', () => {
    service.importRecord.mockReturnValue({ id: 'st-1' });
    const req = { user: { sub: 'u-1' } } as never;
    const dto = { profile_id: 'p-1', admission_number: 'A1' } as never;
    controller.importRecord(dto, req);
    expect(service.importRecord).toHaveBeenCalledWith(dto, 'u-1');
  });

  it('assignClass forwards profileId, class_id, sub and the route school scope', () => {
    service.assignToClass.mockReturnValue({ assigned: true });
    const organizationScope = { tenantWide: false, organizationIds: ['org-a'] };
    const req = { user: { sub: 'u-2' }, organizationScope } as never;
    const dto = { class_id: 'c-2' } as never;
    controller.assignClass('p-2', dto, req);
    expect(service.assignToClass).toHaveBeenCalledWith(
      'p-2',
      'c-2',
      'u-2',
      organizationScope,
    );
  });

  it('assignClass fails closed to an empty school scope when none was published', () => {
    const req = { user: { sub: 'u-2' } } as never;
    controller.assignClass('p-2', { class_id: 'c-2' } as never, req);
    expect(service.assignToClass).toHaveBeenLastCalledWith(
      'p-2',
      'c-2',
      'u-2',
      {
        tenantWide: false,
        organizationIds: [],
      },
    );
  });

  it('restricts class reassignment to admins because it closes the current enrollment', () => {
    expect(
      Reflect.getMetadata(ROLES_KEY, controller.assignClass) as string[],
    ).toEqual([UserRole.ADMIN]);
  });
});
