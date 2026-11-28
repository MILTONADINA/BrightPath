import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryCertificateVerificationController } from './tertiary-certificate-verification.controller';
import { TertiaryCertificateVerificationService } from './tertiary-certificate-verification.service';
import { tertiaryClock } from './tertiary-db.helper';
import {
  GRADUATION_NOW,
  graduationShapeWorld,
} from './tertiary-graduation-shape.spec-helper';
import { SCHOOL, TENANT } from './tertiary.spec-helper';

/** INV-CONTRACT-023: public verification answers one published shape for known and unknown hashes. */
describe('INV-CONTRACT-023 tertiary certificate verification matches its published DTO', () => {
  beforeEach(() =>
    jest.spyOn(tertiaryClock, 'now').mockReturnValue(GRADUATION_NOW),
  );
  afterEach(() => jest.restoreAllMocks());

  it('verify: a valid certificate, an unknown hash and a malformed hash', async () => {
    const s = graduationShapeWorld();
    const certificate = await s.issue();
    const verification = new TertiaryCertificateVerificationService(
      s.w.prisma,
      s.signer,
    );
    const valid = await verification.verify(
      TENANT,
      SCHOOL,
      certificate.content_sha256,
    );
    expect(valid.result).toBe('valid');
    const unknown = await verification.verify(TENANT, SCHOOL, 'f'.repeat(64));
    const malformed = await verification.verify(TENANT, SCHOOL, 'not-a-hash');
    expect(unknown.result).toBe('not_found');
    for (const body of [valid, unknown, malformed]) {
      expect(
        routeResponseMismatches(
          TertiaryCertificateVerificationController,
          'verify',
          body,
        ),
      ).toEqual([]);
    }
  });
});
