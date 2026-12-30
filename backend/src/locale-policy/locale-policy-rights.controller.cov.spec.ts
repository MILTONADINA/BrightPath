import { BadRequestException } from '@nestjs/common';
import { LocalePolicyRightsController } from './locale-policy-rights.controller';

const req = {
  user: { sub: 'actor-test-1', tenant_id: 'tenant-test-1' },
  organizationScope: { tenantWide: true, organizationIds: [] as string[] },
};

describe('LocalePolicyRightsController methods', () => {
  const intake = { open: jest.fn().mockResolvedValue({ receipt: 'r1' }) };
  const erasure = {
    read: jest.fn().mockResolvedValue({ id: 'case-1' }),
    approve: jest.fn().mockResolvedValue({ id: 'case-1', plan: 'approved' }),
    execute: jest.fn().mockResolvedValue({ id: 'case-1', plan: 'executed' }),
  };
  const controller = new LocalePolicyRightsController(
    intake as never,
    erasure as never,
  );
  const school = { organization_id: 'org-test-1' };
  const dto = { intent_id: 'idem-test-1' };

  it('opens a case with the session tenant and actor', async () => {
    await expect(
      controller.open(req, dto as never, 'idem-test-1'),
    ).resolves.toEqual({ receipt: 'r1' });
    expect(intake.open).toHaveBeenCalledWith(
      { tenantId: 'tenant-test-1', actorId: 'actor-test-1' },
      dto,
    );
  });

  it('reads, approves and executes against the school on the query', async () => {
    await expect(
      controller.read(req, 'case-1', school as never),
    ).resolves.toEqual({ id: 'case-1' });
    expect(erasure.read).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-test-1',
        actorId: 'actor-test-1',
      }),
      'case-1',
      'org-test-1',
    );
    await expect(
      controller.approve(req, 'case-1', school as never, dto as never),
    ).resolves.toMatchObject({ plan: 'approved' });
    expect(erasure.approve).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'tenant-test-1' }),
      'case-1',
      'org-test-1',
      dto,
    );
    await expect(
      controller.execute(
        req,
        'case-1',
        school as never,
        dto as never,
        undefined,
      ),
    ).resolves.toMatchObject({
      plan: 'executed',
    });
    expect(erasure.execute).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: 'actor-test-1' }),
      'case-1',
      'org-test-1',
      dto,
    );
  });

  it('refuses an intent header that does not match the body', async () => {
    intake.open.mockClear();
    await expect(
      Promise.resolve().then(() =>
        controller.open(req, dto as never, 'other-key-1'),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(intake.open).not.toHaveBeenCalled();
  });
});
