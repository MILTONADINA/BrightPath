import { Test, TestingModule } from '@nestjs/testing';
import { InstitutionPrimaryHomeworkController } from './institution-primary-homework.controller';
import { InstitutionPrimaryHomeworkService } from './services/institution-primary-homework.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('InstitutionPrimaryHomeworkController', () => {
  let controller: InstitutionPrimaryHomeworkController;
  const service = {
    listHomework: jest.fn().mockResolvedValue([]),
    createHomework: jest.fn().mockResolvedValue({ id: 'hw-1' }),
    examPrep: jest.fn().mockResolvedValue([]),
  };
  const req = { user: { sub: 'user-1' } } as never;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InstitutionPrimaryHomeworkController],
      providers: [
        { provide: InstitutionPrimaryHomeworkService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(InstitutionPrimaryHomeworkController);
  });

  afterEach(() => jest.clearAllMocks());

  it('listHomework delegates with caller + filters', async () => {
    await controller.listHomework(req, 'class-1', 'active');
    expect(service.listHomework).toHaveBeenCalledWith(
      'user-1',
      'class-1',
      'active',
    );
  });

  it('listHomework passes undefined filters when omitted', async () => {
    await controller.listHomework(req);
    expect(service.listHomework).toHaveBeenCalledWith(
      'user-1',
      undefined,
      undefined,
    );
  });

  it('createHomework delegates with caller + dto', async () => {
    const dto = {
      class_id: 'c1',
      subject_id: 's1',
      title: 'Read chapter 3',
    };
    await controller.createHomework(req, dto as never);
    expect(service.createHomework).toHaveBeenCalledWith('user-1', dto);
  });

  it('examPrep delegates with caller + examType', async () => {
    await controller.examPrep(req, 'KCPE');
    expect(service.examPrep).toHaveBeenCalledWith('user-1', 'KCPE');
  });

  it('examPrep passes undefined examType when omitted', async () => {
    await controller.examPrep(req);
    expect(service.examPrep).toHaveBeenCalledWith('user-1', undefined);
  });
});
