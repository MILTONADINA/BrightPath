import { Test, TestingModule } from '@nestjs/testing';
import { TransportTripsController } from './transport-trips.controller';
import { TransportTripsService } from './transport-trips.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('TransportTripsController', () => {
  let controller: TransportTripsController;

  const svc = {
    list: jest.fn(),
    today: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  };
  const req = (sub = 'user-1') =>
    ({ user: { sub } }) as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransportTripsController],
      providers: [{ provide: TransportTripsService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TransportTripsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => expect(controller).toBeDefined());

  it('list → service.list(sub, 20) by default', () => {
    svc.list.mockReturnValue('l');
    expect(controller.list(req('a'), {})).toBe('l');
    expect(svc.list).toHaveBeenCalledWith('a', 20);
  });

  it('list → explicit limit', () => {
    controller.list(req('a'), { limit: 5 });
    expect(svc.list).toHaveBeenCalledWith('a', 5);
  });

  it('today → service.today(sub)', () => {
    svc.today.mockReturnValue('t');
    expect(controller.today(req('a'))).toBe('t');
    expect(svc.today).toHaveBeenCalledWith('a');
  });

  it('create → service.create(sub, dto)', () => {
    const dto = { vehicle_id: 'v1', trip_date: '2026-07-14' };
    controller.create(req('a'), dto);
    expect(svc.create).toHaveBeenCalledWith('a', dto);
  });

  it('update → service.update(sub, id, dto)', () => {
    const dto = { status: 'completed' as const };
    controller.update(req('a'), 't1', dto);
    expect(svc.update).toHaveBeenCalledWith('a', 't1', dto);
  });
});
