import { Test, TestingModule } from '@nestjs/testing';
import { EntitlementsController } from './entitlements.controller';
import { EntitlementsService } from './entitlements.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('EntitlementsController', () => {
  let controller: EntitlementsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [EntitlementsController],
      providers: [
        { provide: EntitlementsService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<EntitlementsController>(EntitlementsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
