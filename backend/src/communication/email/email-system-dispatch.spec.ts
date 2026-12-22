import { Test } from '@nestjs/testing';
import { EmailSenderService } from './email-sender.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ApiReplayEffectBoundaryService } from '../../common/api-replay/api-replay-effect-boundary.service';
import { SystemEmailBoundaryService } from './system-email/system-email-boundary.service';
import {
  boundaryFixture,
  issuanceId,
} from './system-email/system-email-boundary.spec-helper';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.MAIL_FROM = 'sender@example.test';

const originalEnv = { ...process.env };
afterEach(() => {
  process.env = { ...originalEnv };
});

async function fixture() {
  process.env.NODE_ENV = 'production';
  const system = boundaryFixture();
  const tenant = {
    reserve: jest.fn().mockResolvedValue('tenant-effect'),
    initiate: jest.fn().mockResolvedValue({ reference: 'tenant-ref' }),
  };
  const module = await Test.createTestingModule({
    providers: [
      EmailSenderService,
      {
        provide: PrismaService,
        useValue: {
          $transaction: async (work: (tx: object) => Promise<unknown>) =>
            work({}),
        },
      },
      { provide: ApiReplayEffectBoundaryService, useValue: tenant },
      { provide: SystemEmailBoundaryService, useValue: system.boundary },
    ],
  }).compile();
  const source = system.resolution()!;
  return {
    system,
    tenant,
    sender: module.get(EmailSenderService),
    options: {
      to: source.recipient,
      subject: source.subject,
      html: source.html,
      text: source.text,
    },
  };
}

describe('EmailSenderService explicit internal context dispatch', () => {
  it('routes a system context to resolver-backed boundary, never tenant boundary', async () => {
    const f = await fixture();
    await expect(
      f.sender.sendEmail(f.options, f.system.context),
    ).resolves.toMatchObject({ success: true, effectState: 'INDETERMINATE' });
    expect(f.system.initiate).toHaveBeenCalledTimes(1);
    expect(f.tenant.initiate).not.toHaveBeenCalled();
  });

  it('preserves missing-context production refusal without simulation', async () => {
    const f = await fixture();
    await expect(f.sender.sendEmail(f.options)).resolves.toEqual({
      success: false,
      error: 'EMAIL_NOT_CONFIGURED',
    });
    expect(f.system.initiate).not.toHaveBeenCalled();
    expect(f.tenant.initiate).not.toHaveBeenCalled();
  });

  it('explicit tenant and legacy tenant contexts retain their UUID-validated boundary', async () => {
    const f = await fixture();
    const scope = {
      tenantId: issuanceId,
      organizationId: issuanceId,
      actorId: issuanceId,
    };
    await expect(
      f.sender.sendEmail(f.options, {
        kind: 'tenant',
        scope,
        intentId: issuanceId,
      }),
    ).resolves.toMatchObject({ success: true });
    await expect(
      f.sender.sendEmail(f.options, { scope, intentId: issuanceId }),
    ).resolves.toMatchObject({ success: true });
    expect(f.tenant.initiate).toHaveBeenCalledTimes(2);
    expect(f.system.initiate).not.toHaveBeenCalled();
  });

  it.each(['tenantId', 'organizationId', 'actorId', 'intentId'] as const)(
    'retains tenant UUID validation for %s with zero provider calls',
    async (field) => {
      const f = await fixture();
      const scope = {
        tenantId: issuanceId,
        organizationId: issuanceId,
        actorId: issuanceId,
      };
      const context =
        field === 'intentId'
          ? { scope, intentId: '' }
          : { scope: { ...scope, [field]: '' }, intentId: issuanceId };
      await expect(f.sender.sendEmail(f.options, context)).resolves.toEqual({
        success: false,
        error: 'EMAIL_EFFECT_SCOPE_INVALID',
      });
      expect(f.tenant.initiate).not.toHaveBeenCalled();
      expect(f.system.initiate).not.toHaveBeenCalled();
    },
  );

  it('guardian/template-style missing scope never selects system mode', async () => {
    const f = await fixture();
    await f.sender.sendEmail({ ...f.options, template: 'guardian-otp' });
    expect(f.system.resolve).not.toHaveBeenCalled();
    expect(f.system.initiate).not.toHaveBeenCalled();
    expect(f.tenant.initiate).not.toHaveBeenCalled();
  });
});
