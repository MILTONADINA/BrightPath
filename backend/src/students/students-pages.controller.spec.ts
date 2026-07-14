import { Test, TestingModule } from '@nestjs/testing';
import { StudentsPagesController } from './students-pages.controller';
import { StudentsPagesService } from './students-pages.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('StudentsPagesController', () => {
  let controller: StudentsPagesController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      activities: jest.fn(),
      classSection: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentsPagesController],
      providers: [{ provide: StudentsPagesService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(StudentsPagesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('activities forwards student id and sub', () => {
    service.activities.mockReturnValue([]);
    const req = { user: { sub: 'u-1' } } as never;
    controller.activities('s-1', req);
    expect(service.activities).toHaveBeenCalledWith('u-1', 's-1');
  });

  it('classSection forwards student id and sub', () => {
    service.classSection.mockReturnValue(null);
    const req = { user: { sub: 'u-2' } } as never;
    controller.classSection('s-2', req);
    expect(service.classSection).toHaveBeenCalledWith('u-2', 's-2');
  });
});
