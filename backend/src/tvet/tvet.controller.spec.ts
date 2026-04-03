import { Test, TestingModule } from '@nestjs/testing';
import { TvetController } from './tvet.controller';
import { TvetService } from './tvet.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('TvetController', () => {
  let controller: TvetController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TvetController],
      providers: [
        { provide: TvetService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TvetController>(TvetController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
