import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { RecognitionController } from './recognition.controller';

/**
 * FR-010 (feature 63): a correction is an authorised, tenant- and school-scoped
 * append. The HTTP path refuses an award outside the tenant or outside the
 * caller's school before any write, and scopes the service to the award school.
 */
describe('FR-010 recognition correction endpoint', () => {
  const capabilityGrants = {
    'recognition.award.correct': {
      tenantWide: false,
      organizationIds: ['school-a'],
    },
  };
  const req = {
    user: { sub: 'u1', tenant_id: 'tenant-1' },
    capabilityGrants,
  } as never;
  const body = {
    intent_id: '6f1c2a3e-9b7d-4c1e-8a55-0d2f7e9b1a10',
    reason: 'Corrected spelling of the award title',
  };

  function build(award: { organization_id: string } | null) {
    const awards = {
      correctAward: jest.fn().mockResolvedValue({ awardId: 'a2', version: 2 }),
    };
    const prisma = {
      recognition_awards: { findFirst: jest.fn().mockResolvedValue(award) },
    };
    const controller = new RecognitionController(
      awards as never,
      prisma as never,
    );
    return { controller, awards, prisma };
  }

  it('refuses an award outside the tenant with NotFound and never corrects', async () => {
    const { controller, awards, prisma } = build(null);
    await expect(
      controller.correctAward(
        'a1a1a1a1-0000-4000-8000-000000000001',
        body,
        req,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.recognition_awards.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 'tenant-1' }),
      }),
    );
    expect(awards.correctAward).not.toHaveBeenCalled();
  });

  it('refuses a caller with no authority in the award school with Forbidden and never corrects', async () => {
    const { controller, awards } = build({ organization_id: 'school-b' });
    await expect(
      controller.correctAward(
        'a1a1a1a1-0000-4000-8000-000000000001',
        body,
        req,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(awards.correctAward).not.toHaveBeenCalled();
  });

  it('appends the correction scoped to the award school, carrying intent and reason', async () => {
    const { controller, awards } = build({ organization_id: 'school-a' });
    const out = await controller.correctAward(
      'a1a1a1a1-0000-4000-8000-000000000001',
      body,
      req,
    );
    expect(out).toEqual({ awardId: 'a2', version: 2 });
    expect(awards.correctAward).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', organizationId: 'school-a' },
      'u1',
      'a1a1a1a1-0000-4000-8000-000000000001',
      { intentId: body.intent_id, reason: body.reason },
      expect.any(Date),
    );
  });
});
