import { Test, TestingModule } from '@nestjs/testing';
import { TvetLogbookEntriesController } from './tvet-logbook-entries.controller';
import { TvetLogbookEntriesService } from './tvet-logbook-entries.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('TvetLogbookEntriesController', () => {
  let controller: TvetLogbookEntriesController;
  let logbook: Record<string, jest.Mock>;

  beforeEach(async () => {
    logbook = {
      createLogbookEntry: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TvetLogbookEntriesController],
      providers: [{ provide: TvetLogbookEntriesService, useValue: logbook }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TvetLogbookEntriesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('createLogbookEntry forwards the caller ownership context and dto', () => {
    logbook.createLogbookEntry.mockReturnValue({ id: 'le-1' });
    const req = {
      user: { tenant_id: 't-1', sub: 'u-1' },
      userRoles: ['student'],
    } as never;
    const dto = { attachment_id: 'a-1', entry: 'Did X' } as never;
    controller.createLogbookEntry(dto, req);
    // R62: the caller's sub + roles travel with the request so the service can
    // enforce student self-ownership; tenant comes from the JWT, not the body.
    expect(logbook.createLogbookEntry).toHaveBeenCalledWith(
      { userId: 'u-1', userRoles: ['student'], tenantId: 't-1' },
      dto,
    );
  });

  it('keeps a STUDENT+unrelated TECHNICIAN caller student-scoped', () => {
    const dto = { attachment_id: 'classmate-a', entry: 'forged' } as never;
    controller.createLogbookEntry(dto, {
      user: { tenant_id: 't-1', sub: 'student-u' },
      userRoles: ['student', 'technician'],
      authorizedRoles: ['student'],
    } as never);

    expect(logbook.createLogbookEntry).toHaveBeenCalledWith(
      { userId: 'student-u', userRoles: ['student'], tenantId: 't-1' },
      dto,
    );
  });

  it('preserves staff authority when TEACHER actually authorized the route', () => {
    const dto = { attachment_id: 'student-a', entry: 'reviewed' } as never;
    controller.createLogbookEntry(dto, {
      user: { tenant_id: 't-1', sub: 'teacher-u' },
      userRoles: ['student', 'teacher'],
      authorizedRoles: ['student', 'teacher'],
    } as never);

    expect(logbook.createLogbookEntry).toHaveBeenCalledWith(
      {
        userId: 'teacher-u',
        userRoles: ['student', 'teacher'],
        tenantId: 't-1',
      },
      dto,
    );
  });

  it('createLogbookEntry defaults tenant/roles to empty when JWT omits them', () => {
    logbook.createLogbookEntry.mockReturnValue({});
    const req = { user: { sub: 'u-2' } } as never;
    const dto = { attachment_id: 'a-2', entry: 'Did Y' } as never;
    controller.createLogbookEntry(dto, req);
    expect(logbook.createLogbookEntry).toHaveBeenCalledWith(
      { userId: 'u-2', userRoles: [], tenantId: '' },
      dto,
    );
  });
});
