import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryCertificateController } from './tertiary-certificate.controller';
import { TertiaryCertificateRevocationService } from './tertiary-certificate-revocation.service';
import { tertiaryClock } from './tertiary-db.helper';
import {
  GRADUATION_NOW,
  graduationShapeWorld,
} from './tertiary-graduation-shape.spec-helper';
import { SCHOOL } from './tertiary.spec-helper';

/** INV-CONTRACT-023: certificate issue and revocation publish what their services return. */
describe('INV-CONTRACT-023 tertiary certificate responses match their published DTOs', () => {
  beforeEach(() =>
    jest.spyOn(tertiaryClock, 'now').mockReturnValue(GRADUATION_NOW),
  );
  afterEach(() => jest.restoreAllMocks());

  it('issue: first issue and its replay (the original bytes)', async () => {
    const s = graduationShapeWorld();
    const first = await s.issue();
    const replay = await s.issue();
    expect(replay.replayed).toBe(true);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(TertiaryCertificateController, 'issue', body),
      ).toEqual([]);
    }
  });

  it('revoke: first revocation and the repeated request', async () => {
    const s = graduationShapeWorld();
    const certificate = await s.issue();
    const revocations = new TertiaryCertificateRevocationService(...s.args);
    const revoke = (n: number) =>
      revocations.revoke(s.w.actor, certificate.id, {
        organization_id: SCHOOL,
        reason: 'Issued in error',
        intent_id: `intent-revoke-${n}`,
      });
    const first = await revoke(1);
    const again = await revoke(2);
    expect(again.replayed).toBe(true);
    for (const body of [first, again]) {
      expect(
        routeResponseMismatches(TertiaryCertificateController, 'revoke', body),
      ).toEqual([]);
    }
  });
});
