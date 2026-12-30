import { DomainException } from '../common/errors/domain.exception';
import {
  assertCountryProfileOperationReleased,
  evaluateCountryProfileRelease,
} from './country-profiles-release.helper';
import {
  assertCountryProfileStagedRecovery,
  decideCountryProfileStagedRecovery,
  countryProfileAuthorityCondition,
} from './country-profiles-recovery.helper';
import * as staged from '../common/release-recovery/staged-recovery.helper';
import * as admission from '../common/release-recovery/profile-admission.helper';

jest.mock('../common/release-recovery/staged-recovery.helper', () => ({
  planStagedRecovery: jest.fn(),
}));
jest.mock('../common/release-recovery/profile-admission.helper', () => ({
  ...jest.requireActual('../common/release-recovery/profile-admission.helper'),
  evaluateExecutableOperations: jest.fn(),
  isOperationExecutable: jest.fn(),
}));

const verifier = jest.fn();
const snap = (over: Record<string, unknown> = {}) => ({
  envelope: {},
  artifact: {},
  controlPlane: { status: 'REACHABLE', anti_rollback_high_water_mark: 1 },
  verifier,
  ...over,
});
const evalWith = (snapshot: unknown) =>
  evaluateCountryProfileRelease('op', 1, (() => snapshot) as never);

describe('evaluateCountryProfileRelease source and admission', () => {
  beforeEach(() => jest.resetAllMocks());

  it('denies a source that returns a non-object or a snapshot without a verifier', () => {
    for (const bad of [null, 'x', 5, { verifier: 'nope' }, {}]) {
      expect(evalWith(bad)).toMatchObject({
        executable: false,
        refusal: 'RELEASE_PROFILE_SOURCE_ERROR',
        authority_unavailable: true,
      });
    }
    expect(
      evaluateCountryProfileRelease('op', 1, (() => {
        throw new Error('x');
      }) as never),
    ).toMatchObject({ refusal: 'RELEASE_PROFILE_SOURCE_ERROR' });
  });

  it('treats any refusal as an authority outage when the control plane is missing or unreachable', () => {
    (admission.evaluateExecutableOperations as jest.Mock).mockReturnValue({
      admitted: false,
      refusal: 'PROFILE_EXPIRED',
    });
    expect(evalWith(snap({ controlPlane: null }))).toMatchObject({
      refusal: 'PROFILE_EXPIRED',
      authority_unavailable: true,
    });
    expect(
      evalWith(
        snap({
          controlPlane: {
            status: 'UNREACHABLE',
            anti_rollback_high_water_mark: null,
          },
        }),
      ),
    ).toMatchObject({ authority_unavailable: true });
  });

  it('keeps an ordinary refusal retry-free while the authority is healthy and the verifier configured', () => {
    (admission.evaluateExecutableOperations as jest.Mock).mockReturnValue({
      admitted: false,
      refusal: 'PROFILE_EXPIRED',
    });
    expect(evalWith(snap())).toMatchObject({
      executable: false,
      refusal: 'PROFILE_EXPIRED',
      authority_unavailable: false,
      activates: false,
    });
  });

  it('denies an operation outside the admitted profile and allows a listed one', () => {
    (admission.evaluateExecutableOperations as jest.Mock).mockReturnValue({
      admitted: true,
    });
    (admission.isOperationExecutable as jest.Mock).mockReturnValue(false);
    expect(evalWith(snap())).toMatchObject({
      refusal: 'OPERATION_NOT_IN_PROFILE',
      executable: false,
    });
    (admission.isOperationExecutable as jest.Mock).mockReturnValue(true);
    expect(evalWith(snap())).toMatchObject({
      executable: true,
      refusal: null,
      operation_id: 'op',
    });
  });

  it('assert passes silently for an executable operation and logs without payloads when denied', () => {
    (admission.evaluateExecutableOperations as jest.Mock).mockReturnValue({
      admitted: true,
    });
    (admission.isOperationExecutable as jest.Mock).mockReturnValue(true);
    const warn = jest.fn();
    expect(() =>
      assertCountryProfileOperationReleased(
        { warn } as never,
        'op' as never,
        1,
        (() => snap()) as never,
      ),
    ).not.toThrow();
    expect(warn).not.toHaveBeenCalled();
    (admission.isOperationExecutable as jest.Mock).mockReturnValue(false);
    expect(() =>
      assertCountryProfileOperationReleased(
        { warn } as never,
        'op' as never,
        1,
        (() => snap()) as never,
      ),
    ).toThrow(DomainException);
    expect(warn.mock.calls[0][0]).toContain(
      'release.operation.denied operation=op refusal=OPERATION_NOT_IN_PROFILE',
    );
  });
});

describe('country profile recovery helpers', () => {
  const cp = { status: 'REACHABLE', anti_rollback_high_water_mark: 1 } as never;
  it('derives the authority condition in order of severity', () => {
    expect(
      countryProfileAuthorityCondition('ENABLED' as never, null, true),
    ).toBe('CONTROL_PLANE_UNAVAILABLE');
    expect(countryProfileAuthorityCondition('REVOKED' as never, cp, true)).toBe(
      'PROFILE_REVOKED',
    );
    expect(
      countryProfileAuthorityCondition('SUSPENDED' as never, cp, true),
    ).toBe('PROFILE_SUSPENDED');
    expect(countryProfileAuthorityCondition(null, cp, true)).toBe(
      'PROFILE_SUSPENDED',
    );
    expect(
      countryProfileAuthorityCondition('ENABLED' as never, cp, false),
    ).toBe('OPERATION_METADATA_REMOVED');
    expect(countryProfileAuthorityCondition('ENABLED' as never, cp, true)).toBe(
      'ACTIVE',
    );
  });

  it('returns an accepted staged recovery plan and refuses others with the right availability', () => {
    const plan = { accepted: true, steps: [] };
    (staged.planStagedRecovery as jest.Mock).mockReturnValue(plan);
    expect(assertCountryProfileStagedRecovery('t', 'k')).toBe(plan);
    for (const refusal of [
      'VERIFIER_NOT_CONFIGURED',
      'VERIFIER_ERROR',
      'TARGET_INCOMPATIBLE',
    ]) {
      (staged.planStagedRecovery as jest.Mock).mockReturnValue({
        accepted: false,
        refusal,
      });
      expect(() => assertCountryProfileStagedRecovery('t', 'k')).toThrow(
        DomainException,
      );
    }
    expect(decideCountryProfileStagedRecovery('t', 'k', {})).toEqual({
      accepted: false,
      refusal: 'TARGET_INCOMPATIBLE',
    });
  });
});
