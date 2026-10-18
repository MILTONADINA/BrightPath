import { OnboardingValidationService } from './onboarding-validation.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OnboardingValidationService', () => {
  let service: OnboardingValidationService;
  let findMany: jest.Mock;

  beforeEach(() => {
    findMany = jest.fn();
    const prisma = {
      onboarding_state: { findMany },
    } as unknown as PrismaService;
    service = new OnboardingValidationService(prisma);
  });

  const USER = 'user-1';

  it('scopes the query to the user and reads a stable page', async () => {
    findMany.mockResolvedValue([]);
    await service.validate(USER);
    expect(findMany).toHaveBeenCalledWith({
      where: { user_id: USER },
      orderBy: { id: 'asc' },
      select: { id: true, completed_steps: true, completed_at: true },
      take: 100,
    });
  });

  it('INV-TRUTH-004 exhausts persona pages before validating completion', async () => {
    findMany
      .mockResolvedValueOnce(
        Array.from({ length: 100 }, (_, index) => ({
          id: `state-${String(index).padStart(3, '0')}`,
          completed_steps: [],
          completed_at: null,
        })),
      )
      .mockResolvedValueOnce([
        {
          id: 'state-100',
          completed_steps: ['org_basics', 'academic_setup'],
          completed_at: null,
        },
      ]);

    const result = await service.validate(USER);

    expect(result.isValid).toBe(true);
    expect(findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ cursor: { id: 'state-099' }, skip: 1 }),
    );
  });

  it('returns the not-started empty state when there are no rows', async () => {
    findMany.mockResolvedValue([]);
    const result = await service.validate(USER);
    expect(result).toEqual({
      isValid: false,
      missingRequiredSteps: ['org_basics', 'academic_setup'],
      missingRecommendedSteps: [
        'branding',
        'plan_billing',
        'payment_integrations',
        'communication_integrations',
        'data_import',
        'roles_invites',
        'policies_defaults',
        'templates',
      ],
      canProceed: false,
      warnings: ['Onboarding not started. Please complete setup.'],
    });
  });

  it('is valid and can proceed once all required steps are complete', async () => {
    findMany.mockResolvedValue([
      {
        completed_steps: ['org_basics', 'academic_setup', 'branding'],
        completed_at: null,
      },
    ]);
    const result = await service.validate(USER);
    expect(result.isValid).toBe(true);
    expect(result.canProceed).toBe(true);
    expect(result.missingRequiredSteps).toEqual([]);
    expect(result.missingRecommendedSteps).not.toContain('branding');
    // No required warning, but recommended steps still pending -> one warning.
    expect(result.warnings).toEqual([
      'Recommended steps still pending: plan_billing, payment_integrations, communication_integrations, data_import, roles_invites, policies_defaults, templates.',
    ]);
  });

  it('flags missing required steps and blocks proceeding', async () => {
    findMany.mockResolvedValue([
      { completed_steps: ['org_basics'], completed_at: null },
    ]);
    const result = await service.validate(USER);
    expect(result.isValid).toBe(false);
    expect(result.canProceed).toBe(false);
    expect(result.missingRequiredSteps).toEqual(['academic_setup']);
    expect(result.warnings[0]).toContain('Complete required steps');
  });

  it('aggregates completed steps across multiple persona rows', async () => {
    findMany.mockResolvedValue([
      { completed_steps: ['org_basics'], completed_at: null },
      { completed_steps: ['academic_setup'], completed_at: null },
    ]);
    const result = await service.validate(USER);
    expect(result.isValid).toBe(true);
    expect(result.missingRequiredSteps).toEqual([]);
  });

  it('lets a user who finished onboarding proceed even if step tracking is incomplete', async () => {
    findMany.mockResolvedValue([
      { completed_steps: [], completed_at: new Date() },
    ]);
    const result = await service.validate(USER);
    expect(result.isValid).toBe(false);
    expect(result.canProceed).toBe(true);
    expect(result.missingRequiredSteps).toEqual([
      'org_basics',
      'academic_setup',
    ]);
    // Both required and recommended warnings present.
    expect(result.warnings).toHaveLength(2);
    expect(result.warnings[0]).toContain('Complete required steps');
    expect(result.warnings[1]).toContain('Recommended steps still pending');
  });

  it('produces no step warnings when every step is complete', async () => {
    findMany.mockResolvedValue([
      {
        completed_steps: [
          'org_basics',
          'academic_setup',
          'branding',
          'plan_billing',
          'payment_integrations',
          'communication_integrations',
          'data_import',
          'roles_invites',
          'policies_defaults',
          'templates',
        ],
        completed_at: new Date(),
      },
    ]);
    const result = await service.validate(USER);
    expect(result.isValid).toBe(true);
    expect(result.canProceed).toBe(true);
    expect(result.missingRecommendedSteps).toEqual([]);
    expect(result.warnings).toEqual([]);
  });
});
