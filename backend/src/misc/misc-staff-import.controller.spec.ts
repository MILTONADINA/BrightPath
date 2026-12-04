import { Test, TestingModule } from '@nestjs/testing';
import { MiscStaffImportController } from './misc-staff-import.controller';
import { MiscStaffImportReadService } from './misc-staff-import-read.service';
import { MiscStaffImportWriteService } from './misc-staff-import-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MiscStaffImportController', () => {
  let controller: MiscStaffImportController;
  const read = {
    getContext: jest.fn(),
    getDepartments: jest.fn(),
    getClasses: jest.fn(),
    getImportedStaffWithoutAuth: jest.fn(),
    checkEmail: jest.fn(),
    checkEmployeeNumber: jest.fn(),
  };
  const write = {
    createProfile: jest.fn(),
    createStaffRecord: jest.fn(),
    assignHod: jest.fn(),
  };
  const user = { sub: 'u1', email: 'a@b.c' };
  const scope = { tenantWide: false, organizationIds: ['s1'] };
  const req = { organizationScope: scope };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscStaffImportController],
      providers: [
        { provide: MiscStaffImportReadService, useValue: read },
        { provide: MiscStaffImportWriteService, useValue: write },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscStaffImportController);
  });

  afterEach(() => jest.clearAllMocks());

  it('getContext passes sub + email', () => {
    read.getContext.mockReturnValue({ user: { id: 'u1' } });
    expect(controller.getContext(user)).toEqual({ user: { id: 'u1' } });
    expect(read.getContext).toHaveBeenCalledWith('u1', 'a@b.c');
  });

  it('getContext defaults email to empty string', () => {
    controller.getContext({ sub: 'u1' });
    expect(read.getContext).toHaveBeenCalledWith('u1', '');
  });

  it('getDepartments delegates with sub', () => {
    read.getDepartments.mockReturnValue([{ name: 'Math' }]);
    expect(controller.getDepartments(user, req)).toEqual([{ name: 'Math' }]);
    expect(read.getDepartments).toHaveBeenCalledWith('u1', scope);
  });

  it('getClasses delegates with sub', () => {
    controller.getClasses(user, req);
    expect(read.getClasses).toHaveBeenCalledWith('u1', scope);
  });

  it('getImportedStaffWithoutAuth delegates with sub', () => {
    read.getImportedStaffWithoutAuth.mockReturnValue([{ id: 'p1' }]);
    expect(controller.getImportedStaffWithoutAuth(user, req)).toEqual([
      { id: 'p1' },
    ]);
    expect(read.getImportedStaffWithoutAuth).toHaveBeenCalledWith('u1', scope);
  });

  it('checkEmail delegates query email', () => {
    controller.checkEmail({ email: 'x@y.z' }, user, req);
    expect(read.checkEmail).toHaveBeenCalledWith('u1', scope, 'x@y.z');
  });

  it('checkEmployeeNumber delegates query number', () => {
    controller.checkEmployeeNumber({ employeeNumber: 'EMP1' }, user, req);
    expect(read.checkEmployeeNumber).toHaveBeenCalledWith('u1', scope, 'EMP1');
  });

  it('createProfile delegates dto + sub', () => {
    const dto: any = { full_name: 'A', email: 'a@b.c' };
    controller.createProfile(dto, user);
    expect(write.createProfile).toHaveBeenCalledWith('u1', dto);
  });

  it('createStaffRecord delegates dto + sub', () => {
    const dto: any = { profileId: 'p1', employeeNumber: 'EMP1' };
    controller.createStaffRecord(dto, user, req);
    expect(write.createStaffRecord).toHaveBeenCalledWith('u1', scope, dto);
  });

  it('assignHod delegates dto + sub', () => {
    const dto: any = { departmentName: 'Math', hodId: 'h1' };
    controller.assignHod(dto, user, req);
    expect(write.assignHod).toHaveBeenCalledWith('u1', scope, dto);
  });
});
