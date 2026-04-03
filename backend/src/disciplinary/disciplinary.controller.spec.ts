import { Test, TestingModule } from '@nestjs/testing';
import { DisciplinaryController } from './disciplinary.controller';
import { DisciplinaryService } from './disciplinary.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('DisciplinaryController', () => {
  let controller: DisciplinaryController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DisciplinaryController],
      providers: [
        { provide: DisciplinaryService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<DisciplinaryController>(DisciplinaryController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
