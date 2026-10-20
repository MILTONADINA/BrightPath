import { Test, TestingModule } from '@nestjs/testing';
import { ResearchProjectsController } from './research-projects.controller';
import { ResearchProjectsService } from './research-projects.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('ResearchProjectsController', () => {
  let controller: ResearchProjectsController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      findAll: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ResearchProjectsController],
      providers: [{ provide: ResearchProjectsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ResearchProjectsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('findAll forwards the caller sub', () => {
    service.findAll.mockReturnValue([]);
    const req = { user: { sub: 'u-1' } } as never;
    controller.findAll(req, { limit: 10, after: 'rp-0' });
    expect(service.findAll).toHaveBeenCalledWith('u-1', {
      limit: 10,
      after: 'rp-0',
    });
  });

  it('create forwards sub and dto', () => {
    service.create.mockReturnValue({ id: 'rp-1' });
    const req = { user: { sub: 'u-2' } } as never;
    const dto = { title: 'Thesis' } as never;
    controller.create(req, dto);
    expect(service.create).toHaveBeenCalledWith('u-2', dto);
  });

  it('update forwards id, sub and dto', () => {
    service.update.mockReturnValue({ id: 'rp-3' });
    const req = { user: { sub: 'u-3' } } as never;
    const dto = { status: 'approved' } as never;
    controller.update('rp-3', req, dto);
    expect(service.update).toHaveBeenCalledWith('rp-3', 'u-3', dto);
  });

  it('remove forwards id and sub', () => {
    service.remove.mockReturnValue({ deleted: true });
    const req = { user: { sub: 'u-4' } } as never;
    controller.remove('rp-4', req);
    expect(service.remove).toHaveBeenCalledWith('rp-4', 'u-4');
  });

  // RolesGuard is stubbed above, so assert the @Roles metadata it would read.
  describe('@Roles metadata', () => {
    const rolesFor = (handler: (...args: never[]) => unknown): unknown =>
      Reflect.getMetadata(ROLES_KEY, handler);
    const proto = ResearchProjectsController.prototype;

    it.each([
      ['create', proto.create],
      ['update', proto.update],
      ['remove', proto.remove],
    ])('%s is limited to ADMIN/PRINCIPAL/HOD', (_name, handler) => {
      expect(rolesFor(handler)).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
        UserRole.HOD,
      ]);
    });

    it('findAll excludes STUDENT and PARENT', () => {
      const roles = rolesFor(proto.findAll) as UserRole[];
      expect(roles).toEqual(
        expect.arrayContaining([UserRole.ADMIN, UserRole.TEACHER]),
      );
      expect(roles).not.toContain(UserRole.STUDENT);
      expect(roles).not.toContain(UserRole.PARENT);
    });
  });
});
