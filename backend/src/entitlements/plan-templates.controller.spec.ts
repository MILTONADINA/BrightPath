import { Test, TestingModule } from '@nestjs/testing';
import { PlanTemplatesController } from './plan-templates.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('PlanTemplatesController', () => {
  let controller: PlanTemplatesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlanTemplatesController],
      providers: [
        { provide: PrismaService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<PlanTemplatesController>(PlanTemplatesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
