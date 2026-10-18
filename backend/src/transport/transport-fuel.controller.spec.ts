import { Test, TestingModule } from '@nestjs/testing';
import { TransportFuelController } from './transport-fuel.controller';
import { TransportFuelService } from './transport-fuel.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('TransportFuelController', () => {
  let controller: TransportFuelController;

  const svc = { list: jest.fn(), create: jest.fn() };
  const req = (sub = 'user-1') =>
    ({ user: { sub } }) as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportFuelController],
      providers: [{ provide: TransportFuelService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TransportFuelController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => expect(controller).toBeDefined());

  it('list → service.list(sub, 20) by default, the documented default', () => {
    svc.list.mockReturnValue('l');
    expect(controller.list(req('a'), {})).toBe('l');
    expect(svc.list).toHaveBeenCalledWith('a', 20);
  });

  it('list → explicit limit', () => {
    controller.list(req('a'), { limit: 5 });
    expect(svc.list).toHaveBeenCalledWith('a', 5);
  });

  it('create → service.create(sub, dto)', () => {
    const dto = { vehicle_id: 'v1', date: '2026-07-14', liters: 1, cost: 2 };
    controller.create(req('a'), dto);
    expect(svc.create).toHaveBeenCalledWith('a', dto);
  });
});
