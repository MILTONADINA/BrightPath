import { Test, TestingModule } from '@nestjs/testing';
import { MaintenanceRequestsController } from './maintenance-requests.controller';
import { MaintenanceRequestsService } from './maintenance-requests.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { getStaffRoles } from '../auth/app-roles';
import { CompleteWorkOrderDto } from './dto/maintenance-completion.dto';

describe('MaintenanceRequestsController', () => {
  let controller: MaintenanceRequestsController;

  const svc = {
    stats: jest.fn(),
    list: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    complete: jest.fn(),
  };
  const req = (sub = 'user-1') =>
    ({ user: { sub } }) as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MaintenanceRequestsController],
      providers: [{ provide: MaintenanceRequestsService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MaintenanceRequestsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => expect(controller).toBeDefined());

  it('stats → service.stats(sub)', () => {
    svc.stats.mockReturnValue('s');
    expect(controller.stats(req('a'))).toBe('s');
    expect(svc.stats).toHaveBeenCalledWith('a');
  });

  it('list → service.list(sub, pagination query)', () => {
    svc.list.mockReturnValue('l');
    expect(controller.list(req('a'), {})).toBe('l');
    expect(svc.list).toHaveBeenCalledWith('a', {});
  });

  it('list → passes an explicit limit', () => {
    controller.list(req('a'), { limit: 5 });
    expect(svc.list).toHaveBeenCalledWith('a', { limit: 5 });
  });

  it('findOne → service.findOne(sub, id)', () => {
    svc.findOne.mockReturnValue('one');
    expect(controller.findOne(req('a'), 'r1')).toBe('one');
    expect(svc.findOne).toHaveBeenCalledWith('a', 'r1');
  });

  it('create → service.create(sub, dto)', () => {
    const dto = { title: 't', category: 'c', priority: 'normal' as const };
    controller.create(req('a'), dto);
    expect(svc.create).toHaveBeenCalledWith('a', dto);
  });

  it('authorizes CLEANER only for the report-issue create endpoint', () => {
    expect(getStaffRoles()).toContain(UserRole.CLEANER);
    const createRoles = Reflect.getMetadata(
      ROLES_KEY,
      MaintenanceRequestsController.prototype.create,
    ) as string[];
    expect(createRoles).toContain(UserRole.CLEANER);
    for (const method of ['stats', 'list', 'findOne', 'update'] as const) {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        MaintenanceRequestsController.prototype[method],
      ) as string[];
      expect(roles).not.toContain(UserRole.CLEANER);
    }
  });

  it('update → service.update(sub, id, dto)', () => {
    const dto = { status: 'completed' as const };
    controller.update(req('a'), 'r1', dto);
    expect(svc.update).toHaveBeenCalledWith('a', 'r1', dto);
  });

  // FR-006 (BP-BLUEPRINT-0752-001): POST /maintenance/work-orders/:id/completion
  // hands the authenticated caller (the acceptor) and the validated body to the
  // service; the service decides acceptance, separation and staleness.
  it('FR-006 BP-BLUEPRINT-0752-001: POST work-orders/:id/completion → service.complete(sub, id, dto)', () => {
    const dto = {
      intent_id: 'intent-maint-complete-01',
      workOrderVersion: 3,
      performerRef: 'performer-1',
      performedAt: '2026-11-10T08:30:00Z',
      cost: { amount: '125.50', currency: 'ZAR' },
      financeRef: 'FIN-2026-0042',
      inspectionRef: 'INSP-2026-0107',
      inspectionAccepted: true,
      nextDueRule: 'annual',
    };
    const body = Object.assign(new CompleteWorkOrderDto(), dto);
    controller.complete(req('inspector-1'), 'r1', body);
    expect(svc.complete).toHaveBeenCalledWith('inspector-1', 'r1', body);
  });
});
