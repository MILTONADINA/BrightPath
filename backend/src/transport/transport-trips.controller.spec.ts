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
    recordBoarding: jest.fn(),
    recordAlighting: jest.fn(),
    getManifest: jest.fn(),
    resolveHandover: jest.fn(),
  };
  const req = (sub = 'user-1') =>
    ({
      user: { sub, tenant_id: 'tenant-1' },
    }) satisfies AuthenticatedRequest;
  const actor = (userId: string) => ({ tenantId: 'tenant-1', userId });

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
    expect(svc.list).toHaveBeenCalledWith(actor('a'), 20, undefined);
  });

  it('list → explicit limit', () => {
    controller.list(req('a'), { limit: 5 });
    expect(svc.list).toHaveBeenCalledWith(actor('a'), 5, undefined);
  });

  it('list → forwards the page so older trips are reachable', () => {
    controller.list(req('a'), { limit: 5, page: 4 });
    expect(svc.list).toHaveBeenCalledWith(actor('a'), 5, 4);
  });

  it('today → service.today(sub, limit, page)', () => {
    svc.today.mockReturnValue('t');
    expect(controller.today(req('a'), { limit: 50, page: 2 })).toBe('t');
    expect(svc.today).toHaveBeenCalledWith(actor('a'), 50, 2);
  });

  it('create → service.create(sub, dto)', () => {
    const dto = {
      intent_id: 'intent-1',
      vehicle_id: 'v1',
      trip_date: '2026-07-14',
    };
    controller.create(req('a'), dto);
    expect(svc.create).toHaveBeenCalledWith(actor('a'), dto);
  });

  it('update → service.update(sub, id, dto)', () => {
    const dto = { status: 'completed' as const };
    controller.update(req('a'), 't1', dto);
    expect(svc.update).toHaveBeenCalledWith(actor('a'), 't1', dto);
  });

  describe('BPA-TRANSPORT custody', () => {
    it('board / alight / manifest / resolve delegate the actor, trip and body', () => {
      const dto = {
        event_id: 'e1',
        student_id: 's1',
        captured_at: '2026-10-12T06:40:00Z',
        outcome: 'uncertain' as const,
        resolution_id: 'res-1',
        reason: 'verified',
        verification_ref: 'ref-1',
      };
      svc.recordBoarding.mockReturnValue('b');
      svc.recordAlighting.mockReturnValue('a');
      svc.getManifest.mockReturnValue('m');
      svc.resolveHandover.mockReturnValue('r');
      expect(controller.board(req('u1'), 't1', dto)).toBe('b');
      expect(controller.alight(req('u1'), 't1', dto)).toBe('a');
      expect(controller.manifest(req('u1'), 't1')).toBe('m');
      expect(controller.resolveHandover(req('u2'), 't1', 'ev1', dto)).toBe('r');
      expect(svc.recordBoarding).toHaveBeenCalledWith(actor('u1'), 't1', dto);
      expect(svc.recordAlighting).toHaveBeenCalledWith(actor('u1'), 't1', dto);
      expect(svc.getManifest).toHaveBeenCalledWith(actor('u1'), 't1');
      expect(svc.resolveHandover).toHaveBeenCalledWith(
        actor('u2'),
        't1',
        'ev1',
        dto,
      );
    });
  });
});
