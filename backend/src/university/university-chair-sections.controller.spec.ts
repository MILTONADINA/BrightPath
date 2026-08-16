import { Test, TestingModule } from '@nestjs/testing';
import { UniversityChairSectionsController } from './university-chair-sections.controller';
import { UniversityChairSectionsService } from './university-chair-sections.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('UniversityChairSectionsController', () => {
  let controller: UniversityChairSectionsController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      createSection: jest.fn(),
      updateSection: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UniversityChairSectionsController],
      providers: [
        { provide: UniversityChairSectionsService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(UniversityChairSectionsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('createSection forwards sub and dto', () => {
    service.createSection.mockReturnValue({ id: 'sec-1' });
    const req = {
      user: { sub: 'u-1', tenant_id: 't-1' },
      userRoles: ['department_chair'],
    } as never;
    const dto = { courseId: 'c-1', code: 'A' } as never;
    controller.createSection(dto, req);
    expect(service.createSection).toHaveBeenCalledWith('u-1', dto, [
      'department_chair',
    ]);
  });

  it('createSection defaults sub to empty when absent', () => {
    service.createSection.mockReturnValue({});
    const req = { user: {} } as never;
    const dto = { courseId: 'c-2' } as never;
    controller.createSection(dto, req);
    expect(service.createSection).toHaveBeenCalledWith(undefined, dto, []);
  });

  it('updateSection forwards sub, sectionId and dto', () => {
    service.updateSection.mockReturnValue({ id: 'sec-3' });
    const req = { user: { sub: 'u-3', tenant_id: 't-3' } } as never;
    const dto = { instructorId: 'i-3' } as never;
    controller.updateSection('sec-3', dto, req);
    expect(service.updateSection).toHaveBeenCalledWith('u-3', 'sec-3', dto, []);
  });
});
