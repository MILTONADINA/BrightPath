import { Test, TestingModule } from '@nestjs/testing';
import { StudentsTranscriptController } from './students-transcript.controller';
import { StudentsTranscriptService } from './students-transcript.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('StudentsTranscriptController', () => {
  let controller: StudentsTranscriptController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      getInfo: jest.fn(),
      getHistory: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentsTranscriptController],
      providers: [{ provide: StudentsTranscriptService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(StudentSchoolScopeGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(StudentsTranscriptController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('getInfo forwards student id and sub', () => {
    service.getInfo.mockReturnValue({ id: 's-1' });
    const organizationScope = {
      tenantWide: false,
      organizationIds: ['org-1'],
    };
    const req = { user: { sub: 'u-1' }, organizationScope } as never;
    controller.getInfo('s-1', req);
    expect(service.getInfo).toHaveBeenCalledWith(
      's-1',
      'u-1',
      organizationScope,
    );
  });

  it('getHistory forwards student id, sub and the page query', () => {
    service.getHistory.mockReturnValue([]);
    const organizationScope = {
      tenantWide: false,
      organizationIds: ['org-2'],
    };
    const req = { user: { sub: 'u-2' }, organizationScope } as never;
    controller.getHistory('s-2', req, { limit: 10 });
    expect(service.getHistory).toHaveBeenCalledWith(
      's-2',
      'u-2',
      organizationScope,
      { limit: 10 },
    );
  });

  it.each(['getInfo', 'getHistory'] as const)(
    '%s admits exam officers without dropping existing transcript roles',
    (method) => {
      expect(Reflect.getMetadata(ROLES_KEY, controller[method])).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
        UserRole.TEACHER,
        UserRole.HOD,
        UserRole.EXAM_OFFICER,
      ]);
    },
  );

  it('fails closed when the roles guard did not attach organization scope', () => {
    service.getInfo.mockReturnValue({ id: 's-1' });
    controller.getInfo('s-1', { user: { sub: 'u-1' } } as never);
    expect(service.getInfo).toHaveBeenCalledWith('s-1', 'u-1', {
      tenantWide: false,
      organizationIds: [],
    });
  });
});
