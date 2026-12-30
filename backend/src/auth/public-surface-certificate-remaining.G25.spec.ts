import { TertiaryCertificateVerificationController } from '../tertiary/tertiary-certificate-verification.controller';
import { TertiaryCertificateVerificationService } from '../tertiary/tertiary-certificate-verification.service';
import { UnconfiguredIssuerSigner } from '../tertiary/tertiary-ports';
import {
  recordingBoundary,
  throttle,
} from './public-surface-recording.G25.spec-helper';

describe('G2.5 certificate public minimum', () => {
  it('absent wrong and foreign content addresses write nothing and use explicit caller-requested verification scope', async () => {
    const query = {
      tenant_id: '11111111-1111-4111-8111-111111111111',
      organization_id: '22222222-2222-4222-8222-222222222222',
    };
    for (const hash of ['', 'wrong', 'a'.repeat(64), 'b'.repeat(64)]) {
      const db = await recordingBoundary((model, operation, args) => {
        expect(`${model}.${operation}`).toBe('tertiary_certificates.findFirst');
        expect(args).toMatchObject({
          where: { ...query, content_sha256: hash },
        });
        return null;
      });
      try {
        const controller = new TertiaryCertificateVerificationController(
          new TertiaryCertificateVerificationService(
            db.prisma,
            new UnconfiguredIssuerSigner(),
          ),
        );
        expect(await controller.verify(hash, query)).toEqual({
          result: 'not_found',
          issuer_ref: null,
          award_date: null,
          award_version: null,
        });
        expect(db.writes).toEqual([]);
        expect(db.calls).toHaveLength(/^[0-9a-f]{64}$/.test(hash) ? 1 : 0);
      } finally {
        await db.close();
      }
    }
    throttle(
      TertiaryCertificateVerificationController.prototype.verify,
      'long',
      30,
      60000,
    );
  });
});
