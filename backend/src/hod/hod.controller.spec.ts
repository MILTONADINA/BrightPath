import { Test, TestingModule } from '@nestjs/testing';
import { HodController } from './hod.controller';
import { HodService } from './hod.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('HodController', () => {
  let controller: HodController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HodController],
      providers: [
        { provide: HodService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<HodController>(HodController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
