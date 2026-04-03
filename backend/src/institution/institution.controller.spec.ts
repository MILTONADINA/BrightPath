import { Test, TestingModule } from '@nestjs/testing';
import { InstitutionController } from './institution.controller';
import { PrePrimaryService } from './services/pre-primary.service';
import { PrimaryService } from './services/primary.service';
import { JssService } from './services/jss.service';
import { SecondaryService } from './services/secondary.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('InstitutionController', () => {
  let controller: InstitutionController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InstitutionController],
      providers: [
        { provide: PrePrimaryService, useValue: {} },
        { provide: PrimaryService, useValue: {} },
        { provide: JssService, useValue: {} },
        { provide: SecondaryService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<InstitutionController>(InstitutionController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
