import { OAuthCeremonyController } from '../auth-ceremonies/oauth-ceremony.controller';
import { AuthVerificationController } from './auth-verification.controller';
import { AuthVerificationService } from './auth-verification.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { EmailService } from '../communication/email/email.service';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';
import { FACTOR_NOT_ADMITTED } from './auth-factor-admission.helper';
import {
  recordingBoundary,
  refusal,
  throttle,
} from './public-surface-recording.G25.spec-helper';

describe('G2.5 remaining identity ceremony boundaries', () => {
  it('OAuth start and callback refuse every identifier and token without a data dependency', async () => {
    const db = await recordingBoundary();
    try {
      expect(
        Reflect.getMetadata('design:paramtypes', OAuthCeremonyController) ?? [],
      ).toEqual([]);
      const controller = new OAuthCeremonyController();
      const expected = await refusal(() =>
        controller.start({ provider: 'oidc' }),
      );
      expect(expected.status).toBe(404);
      for (const state of [
        '',
        'wrong',
        'expired',
        'foreign',
        'known',
        'unknown',
      ]) {
        expect(
          await refusal(() =>
            controller.callback({ state, code: 'wrong', intent_id: state }),
          ),
        ).toEqual(expected);
      }
      expect(db.writes).toEqual([]);
      expect(db.calls).toEqual([]);
    } finally {
      await db.close();
    }
  });

  it('verification generate denies pre-tenant delivery equally for known and unknown email in production', async () => {
    const db = await recordingBoundary();
    const saved = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const controller = new AuthVerificationController(
        new AuthVerificationService(
          db.prisma,
          Object.create(RateLimitService.prototype),
          Object.create(EmailService.prototype),
          Object.create(SystemEmailCodeCustody.prototype),
        ),
      );
      for (const email of ['known@example.org', 'unknown@example.org']) {
        expect(await controller.generate({ email })).toEqual(
          FACTOR_NOT_ADMITTED,
        );
      }
      throttle(
        AuthVerificationController.prototype.generate,
        'short',
        3,
        60000,
      );
      expect(db.calls).toEqual([]);
      expect(db.writes).toEqual([]);
    } finally {
      if (saved === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = saved;
      await db.close();
    }
  });
});
