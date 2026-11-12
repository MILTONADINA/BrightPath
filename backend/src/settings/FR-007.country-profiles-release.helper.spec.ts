/**
 * Feature 11 FR-007 / US-11.3 (BP-RELEASE-RECOVERY-001): the country profile
 * select and catalogue publish operations are admitted only by a verified
 * active release profile. Written, not run (owner order 2026-11-10).
 */
import { HttpStatus } from '@nestjs/common';
import { DomainException } from '../common/errors';
import {
  assertCountryProfileOperationReleased,
  COUNTRY_PROFILE_RELEASE_OPERATIONS as OPS,
  countryProfileReleaseException,
  evaluateCountryProfileRelease,
  RELEASE_PROFILE_SOURCE_NOT_CONFIGURED,
  type ActiveReleaseProfileSource,
} from './country-profiles-release.helper';
import { VERIFIER_NOT_CONFIGURED } from '../common/release-recovery/release-recovery.types';

const NOW = Date.UTC(2026, 10, 12);

describe('FR-007 country profile release admission', () => {
  it.each([OPS.SELECT, OPS.CATALOGUE_PUBLISH])(
    'the shipped source denies %s as an authority outage',
    (operation) => {
      const verdict = evaluateCountryProfileRelease(operation, NOW);
      expect(verdict).toMatchObject({
        operation_id: operation,
        executable: false,
        authority_unavailable: true,
        activates: false,
      });
    },
  );

  it('a throwing source is a source error, never healthy', () => {
    const throwing: ActiveReleaseProfileSource = () => {
      throw new Error('store down');
    };
    expect(evaluateCountryProfileRelease(OPS.SELECT, NOW, throwing)).toMatchObject({
      executable: false,
      refusal: 'RELEASE_PROFILE_SOURCE_ERROR',
      authority_unavailable: true,
    });
  });

  it('a reachable control plane with an unconfigured verifier still denies with 503', () => {
    const source: ActiveReleaseProfileSource = () => ({
      envelope: { anything: true },
      artifact: null,
      controlPlane: { status: 'REACHABLE', anti_rollback_high_water_mark: 1 },
      verifier: VERIFIER_NOT_CONFIGURED,
    });
    const verdict = evaluateCountryProfileRelease(OPS.CATALOGUE_PUBLISH, NOW, source);
    expect(verdict.executable).toBe(false);
    expect(verdict.authority_unavailable).toBe(true);
  });

  it('maps an outage to 503 RELEASE.AUTHORITY.UNAVAILABLE and a disabled operation to 404', () => {
    const outage = countryProfileReleaseException(evaluateCountryProfileRelease(OPS.SELECT, NOW));
    expect(outage).toBeInstanceOf(DomainException);
    expect(outage.code).toBe('RELEASE.AUTHORITY.UNAVAILABLE');
    expect(outage.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);

    const disabled = countryProfileReleaseException({
      operation_id: OPS.SELECT,
      executable: false,
      refusal: 'OPERATION_NOT_IN_PROFILE',
      authority_unavailable: false,
      metric: null,
      user_state: null,
      activates: false,
    });
    expect(disabled.code).toBe('RELEASE.OPERATION.DISABLED');
    expect(disabled.getStatus()).toBe(HttpStatus.NOT_FOUND);
  });

  it('US-11.3: the assertion throws and logs only operation, refusal and metric', () => {
    const logger = { warn: jest.fn() };
    expect(() =>
      assertCountryProfileOperationReleased(logger, OPS.SELECT, NOW, RELEASE_PROFILE_SOURCE_NOT_CONFIGURED),
    ).toThrow(DomainException);
    expect(logger.warn).toHaveBeenCalledTimes(1);
    const line = String(logger.warn.mock.calls[0][0]);
    expect(line).toContain(`operation=${OPS.SELECT}`);
    expect(line).not.toMatch(/tenant|organization|envelope|signature/i);
  });
});
