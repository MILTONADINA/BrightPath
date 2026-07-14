import { Test, TestingModule } from '@nestjs/testing';
import { InstitutionJssPathwayController } from './institution-jss-pathway.controller';
import { InstitutionJssPathwayService } from './services/institution-jss-pathway.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('InstitutionJssPathwayController', () => {
  let controller: InstitutionJssPathwayController;
  const service = {
    studentPathway: jest.fn().mockResolvedValue(null),
    selectPathway: jest.fn().mockResolvedValue({ id: 'sel-1' }),
  };
  const req = { user: { sub: 'user-1' } } as never;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InstitutionJssPathwayController],
      providers: [{ provide: InstitutionJssPathwayService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(InstitutionJssPathwayController);
  });

  afterEach(() => jest.clearAllMocks());

  it('studentPathway delegates with caller + studentId', async () => {
    await controller.studentPathway('stu-1', req);
    expect(service.studentPathway).toHaveBeenCalledWith('user-1', 'stu-1');
  });

  it('selectPathway delegates with caller + dto', async () => {
    const dto = {
      student_id: 'stu-1',
      pathway_id: 'pw-1',
      academic_year_id: 'ay-1',
    } as never;
    const res = await controller.selectPathway(dto, req);
    expect(res).toEqual({ id: 'sel-1' });
    expect(service.selectPathway).toHaveBeenCalledWith('user-1', dto);
  });
});
