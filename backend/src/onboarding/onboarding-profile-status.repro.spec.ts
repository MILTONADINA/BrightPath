import { Test, TestingModule } from '@nestjs/testing';
import { OnboardingController } from './onboarding.controller';
import { OnboardingService } from './onboarding.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

/**
 * Convergence repro (onboarding), cycle 1 onboarding.controller.ts:123 and
 * cycle 2 onboarding.controller.ts:124. Clause INV-TRUTH-001 (medium, general):
 * "a 200 response emitted from a failure branch" is a named falsifier.
 *
 * getProfileStatus catches every database error and returns
 * { tenant_id: null, school_id: null } with HTTP 200, which is the same shape as
 * an unassigned profile. The portal polls this during tenant setup.
 */
describe('OnboardingController.getProfileStatus (repro, INV-TRUTH-001)', () => {
  let controller: OnboardingController;
  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OnboardingController],
      providers: [
        { provide: OnboardingService, useValue: {} },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(OnboardingController);
  });

  afterEach(() => jest.clearAllMocks());

  it('surfaces a database failure instead of answering 200 with null tenant fields', async () => {
    mockPrisma.profiles.findUnique.mockRejectedValue(
      new Error('connection reset by peer'),
    );

    await expect(
      controller.getProfileStatus({ sub: 'user-1' }),
    ).rejects.toThrow();
  });
});
