import { Test, TestingModule } from '@nestjs/testing';
import { MiscEnrollmentHistoryController } from './misc-enrollment-history.controller';
import { MiscEnrollmentHistoryService } from './misc-enrollment-history.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('MiscEnrollmentHistoryController', () => {
  let controller: MiscEnrollmentHistoryController;
  const service = {
    transfer: jest.fn(),
    repeat: jest.fn(),
    exit: jest.fn(),
    historyForStudent: jest.fn(),
    historyForClass: jest.fn(),
    currentForStudent: jest.fn(),
  };
  const user = { sub: 'u1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscEnrollmentHistoryController],
      providers: [{ provide: MiscEnrollmentHistoryService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscEnrollmentHistoryController);
  });

  afterEach(() => jest.clearAllMocks());

  it('transfer delegates with the dto', () => {
    service.transfer.mockReturnValue({ id: 't1' });
    const dto: any = { studentId: 's1', toClassId: 'c2' };
    expect(controller.transfer(dto, user)).toEqual({ id: 't1' });
    expect(service.transfer).toHaveBeenCalledWith('u1', dto);
  });

  it('repeat delegates with the dto', () => {
    service.repeat.mockReturnValue({ id: 'r1' });
    const dto: any = { studentId: 's1' };
    expect(controller.repeat(dto, user)).toEqual({ id: 'r1' });
    expect(service.repeat).toHaveBeenCalledWith('u1', dto);
  });

  it('exit delegates with the dto', () => {
    service.exit.mockReturnValue({ id: 'e1' });
    const dto: any = { studentId: 's1' };
    expect(controller.exit(dto, user)).toEqual({ id: 'e1' });
    expect(service.exit).toHaveBeenCalledWith('u1', dto);
  });

  it('historyForStudent delegates with the student id', () => {
    service.historyForStudent.mockReturnValue([]);
    expect(controller.historyForStudent('s1', user)).toEqual([]);
    expect(service.historyForStudent).toHaveBeenCalledWith('u1', 's1');
  });

  it('historyForClass delegates with the class id', () => {
    service.historyForClass.mockReturnValue([]);
    expect(controller.historyForClass('c1', user)).toEqual([]);
    expect(service.historyForClass).toHaveBeenCalledWith('u1', 'c1');
  });

  it('currentForStudent delegates with the student id', () => {
    service.currentForStudent.mockReturnValue({ id: 'cur1' });
    expect(controller.currentForStudent('s1', user)).toEqual({ id: 'cur1' });
    expect(service.currentForStudent).toHaveBeenCalledWith('u1', 's1');
  });

  it.each([
    'transfer',
    'repeat',
    'exit',
    'historyForStudent',
    'historyForClass',
    'currentForStudent',
  ] as const)('keeps REGISTRAR on the %s lifecycle route', (handler) => {
    const roles = new Reflector().get<string[]>(
      ROLES_KEY,
      MiscEnrollmentHistoryController.prototype[handler],
    );
    expect(roles).toContain(UserRole.REGISTRAR);
  });
});
