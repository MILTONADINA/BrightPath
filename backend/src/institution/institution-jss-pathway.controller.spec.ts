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
});
