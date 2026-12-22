import { ConfigService } from '@nestjs/config';
import { EmailService } from '../communication/email/email.service';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { SignupIntentsController } from './signup-intents.controller';
import { SignupIntentsService } from './signup-intents.service';
import {
  recordingBoundary,
  refusal,
  throttle,
} from './public-surface-recording.G25.spec-helper';

/** Tokens are bearer capabilities here: a live foreign token grants only its own intent. */
describe('G2.5 signup token refusals', () => {
  it('absent wrong and expired resume tokens cannot retrieve or mutate known or unknown intents', async () => {
    for (const token of ['', 'wrong', 'expired', 'foreign-nonmatching']) {
      const results: unknown[] = [];
      for (const known of [true, false]) {
        const db = await recordingBoundary((model, operation, args) => {
          expect(`${model}.${operation}`).toBe('signup_intents.findFirst');
          expect(args).toMatchObject({
            where: {
              token,
              status: 'pending',
              OR: [
                { expires_at: null },
                { expires_at: { gt: expect.any(Date) } },
              ],
            },
          });
          return known && token === 'expired'
            ? {
                id: 'intent-a',
                token,
                status: 'pending',
                expires_at: new Date('2000-01-01'),
              }
            : null;
        });
        try {
          const controller = new SignupIntentsController(
            new SignupIntentsService(
              db.prisma,
              new ConfigService(),
              Object.create(EmailService.prototype),
              Object.create(RedirectAllowlistService.prototype),
            ),
          );
          const result = await refusal(() => controller.findByToken(token));
          expect(result.status).toBe(404);
          results.push(result);
          expect(db.writes).toEqual([]);
        } finally {
          await db.close();
        }
      }
      expect(results[0]).toEqual(results[1]);
    }
    throttle(SignupIntentsController.prototype.findByToken, 'short', 20, 60000);
  });

  it('resume mail for expired known and unknown identifiers answers equally and writes nothing', async () => {
    const results: unknown[] = [];
    for (const known of [true, false]) {
      const email = known ? 'known@example.org' : 'unknown@example.org';
      const db = await recordingBoundary((model, operation, args) => {
        expect(`${model}.${operation}`).toBe('signup_intents.findFirst');
        expect(args).toMatchObject({ where: { email, status: 'pending' } });
        return known
          ? {
              id: 'intent-a',
              status: 'pending',
              expires_at: new Date('2000-01-01'),
            }
          : null;
      });
      try {
        const mail: EmailService = Object.create(EmailService.prototype);
        const sent = jest.spyOn(mail, 'sendEmail');
        const controller = new SignupIntentsController(
          new SignupIntentsService(
            db.prisma,
            new ConfigService({ FRONTEND_URL: 'https://portal.example.test' }),
            mail,
            Object.create(RedirectAllowlistService.prototype),
          ),
        );
        results.push(await controller.sendResume({ email }));
        expect(sent).not.toHaveBeenCalled();
        expect(db.writes).toEqual([]);
      } finally {
        await db.close();
      }
    }
    expect(results).toEqual([{ success: true }, { success: true }]);
    throttle(SignupIntentsController.prototype.sendResume, 'short', 3, 60000);
  });
});
