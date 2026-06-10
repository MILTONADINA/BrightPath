import { Test, TestingModule } from '@nestjs/testing';
import { ClinicController } from './clinic.controller';
import { ClinicService } from './clinic.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ClinicController', () => {
  let controller: ClinicController;
  const svc = {
    today: jest.fn().mockResolvedValue([]),
    list: jest.fn().mockResolvedValue({ data: [], meta: {} }),
    findOne: jest.fn().mockResolvedValue({ id: 'v1' }),
    create: jest.fn().mockResolvedValue({ id: 'v1' }),
  };
  const req = { user: { sub: 'user-1' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ClinicController],
      providers: [{ provide: ClinicService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ClinicController);
  });

  afterEach(() => jest.clearAllMocks());

  it('today delegates with the caller sub', () => {
    controller.today(req);
    expect(svc.today).toHaveBeenCalledWith('user-1');
  });

  it('list delegates query + caller sub', () => {
    const q = { page: 1, limit: 25 };
    controller.list(q, req);
    expect(svc.list).toHaveBeenCalledWith('user-1', q);
  });

  it('findOne delegates id + caller sub', () => {
    controller.findOne('v1', req);
    expect(svc.findOne).toHaveBeenCalledWith('v1', 'user-1');
  });

  it('create delegates body + caller sub', () => {
    const body = { student_id: 's1', complaint: 'fever' };
    controller.create(body as any, req);
    expect(svc.create).toHaveBeenCalledWith(body, 'user-1');
  });
});
