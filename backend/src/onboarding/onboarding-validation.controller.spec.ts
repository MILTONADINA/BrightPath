import { Test, TestingModule } from '@nestjs/testing';
import { OnboardingValidationController } from './onboarding-validation.controller';
import { OnboardingValidationService } from './onboarding-validation.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('OnboardingValidationController', () => {
  let controller: OnboardingValidationController;
  const validate = jest.fn();

  beforeEach(async () => {
    validate.mockReset();
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [OnboardingValidationController],
      providers: [
        { provide: OnboardingValidationService, useValue: { validate } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(OnboardingValidationController);
  });

  it('delegates to the service with the authenticated user id', async () => {
    const expected = {
      isValid: true,
      missingRequiredSteps: [],
      missingRecommendedSteps: [],
      canProceed: true,
      warnings: [],
    };
    validate.mockResolvedValue(expected);
    const req = { user: { sub: 'user-123' } } as AuthenticatedRequest;

    await expect(controller.validate(req)).resolves.toBe(expected);
    expect(validate).toHaveBeenCalledWith('user-123');
  });
});
