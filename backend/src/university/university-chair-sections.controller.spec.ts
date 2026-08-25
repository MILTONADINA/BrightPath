import { Test, TestingModule } from '@nestjs/testing';
import { UniversityChairSectionsController } from './university-chair-sections.controller';
import { UniversityChairSectionsService } from './university-chair-sections.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ForbiddenException } from '@nestjs/common';
import { universityTestRequest } from './university-test-context.spec-helper';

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
    const req = universityTestRequest(
      't-1',
      'u-1',
      'department_chair',
      'org-1',
    ) as never;
    const dto = { courseId: 'c-1', code: 'A' } as never;
    controller.createSection(dto, req);
    expect(service.createSection).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't-1', userId: 'u-1' }),
      dto,
    );
  });

  it('createSection fails closed when the guard context is absent', () => {
    service.createSection.mockReturnValue({});
    const req = { user: {} } as never;
    const dto = { courseId: 'c-2' } as never;
    expect(() => controller.createSection(dto, req)).toThrow(
      ForbiddenException,
    );
    expect(service.createSection).not.toHaveBeenCalled();
  });

  it('updateSection forwards sub, sectionId and dto', () => {
    service.updateSection.mockReturnValue({ id: 'sec-3' });
    const req = universityTestRequest(
      't-3',
      'u-3',
      'department_chair',
      'org-3',
    ) as never;
    const dto = { instructorId: 'i-3' } as never;
    controller.updateSection('sec-3', dto, req);
    expect(service.updateSection).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't-3', userId: 'u-3' }),
      'sec-3',
      dto,
    );
  });
});
