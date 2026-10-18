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
    assignClassTeacher: jest.fn(),
    assignHod: jest.fn(),
  };
  const user = { sub: 'u1', email: 'a@b.c' };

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
    expect(controller.getDepartments(user)).toEqual([{ name: 'Math' }]);
    expect(read.getDepartments).toHaveBeenCalledWith('u1');
  });

  it('getClasses delegates with sub', () => {
    controller.getClasses(user);
    expect(read.getClasses).toHaveBeenCalledWith('u1');
  });

  it('getImportedStaffWithoutAuth delegates with sub', () => {
    read.getImportedStaffWithoutAuth.mockReturnValue([{ id: 'p1' }]);
    expect(controller.getImportedStaffWithoutAuth(user)).toEqual([
      { id: 'p1' },
    ]);
    expect(read.getImportedStaffWithoutAuth).toHaveBeenCalledWith('u1');
  });

  it('checkEmail delegates query email', () => {
    controller.checkEmail({ email: 'x@y.z' }, user);
    expect(read.checkEmail).toHaveBeenCalledWith('u1', 'x@y.z');
  });

  it('checkEmployeeNumber delegates query number', () => {
    controller.checkEmployeeNumber({ employeeNumber: 'EMP1' }, user);
    expect(read.checkEmployeeNumber).toHaveBeenCalledWith('u1', 'EMP1');
  });

  it('createProfile delegates dto + sub', () => {
    const dto: any = { full_name: 'A', email: 'a@b.c' };
    controller.createProfile(dto, user);
    expect(write.createProfile).toHaveBeenCalledWith('u1', dto);
  });

  it('createStaffRecord delegates dto + sub', () => {
    const dto: any = { profileId: 'p1', employeeNumber: 'EMP1' };
    controller.createStaffRecord(dto, user);
    expect(write.createStaffRecord).toHaveBeenCalledWith('u1', dto);
  });

  it('assignClassTeacher delegates dto + sub', () => {
    const dto: any = { classSectionId: 'section-1', teacherId: 't1' };
    controller.assignClassTeacher(dto, user);
    expect(write.assignClassTeacher).toHaveBeenCalledWith('u1', dto);
  });

  it('assignHod delegates dto + sub', () => {
    const dto: any = { departmentName: 'Math', hodId: 'h1' };
    controller.assignHod(dto, user);
    expect(write.assignHod).toHaveBeenCalledWith('u1', dto);
  });
});
