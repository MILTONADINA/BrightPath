import { Test, TestingModule } from '@nestjs/testing';
import { MiscImportsController } from './misc-imports.controller';
import { MiscCourseUnitsImportService } from './misc-course-units-import.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MiscImportsController', () => {
  let controller: MiscImportsController;
  const service = { importUnits: jest.fn() };
  const user = { sub: 'u1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscImportsController],
      providers: [
        { provide: MiscCourseUnitsImportService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscImportsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('importCourseUnits delegates with the dto', () => {
    service.importUnits.mockReturnValue({ imported: 3 });
    const dto: any = { units: [] };
    expect(controller.importCourseUnits(dto, user)).toEqual({ imported: 3 });
    expect(service.importUnits).toHaveBeenCalledWith('u1', dto);
  });
});
