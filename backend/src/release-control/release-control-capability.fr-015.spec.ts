import { ForbiddenException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { TYPED_OFFLINE_GRANTS } from '../common/capabilities/typed-offline.capabilities';
import { hasValidatedBffPrincipal } from '../auth/bff-request-intake.guard';
import { ReleaseControlController } from './release-control.controller';
import {
  RELEASE_CONTROL_OPERATION_CAPABILITIES,
  releaseControlCapabilityGranted,
  requireReleaseControlCapability,
} from './release-control-capability.helper';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: jest.fn(),
}));

const bffValidated = hasValidatedBffPrincipal as jest.MockedFunction<
  typeof hasValidatedBffPrincipal
>;
const INTENT = '7d2a3e4f-5a6b-4c7d-8e8f-9a0b1c2d3e4f';
// Test identity only.
const operatorReq = {
  user: { sub: '8e3b4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a', tenant_id: null },
  authorizedRoles: ['platform_admin'],
};

function serviceMock() {
  return {
    admit: jest.fn().mockResolvedValue({}),
    activate: jest.fn().mockResolvedValue({}),
    rollback: jest.fn().mockResolvedValue({}),
    emergencyDisable: jest.fn().mockResolvedValue({}),
    listReceipts: jest.fn().mockResolvedValue({ items: [] }),
  };
}

function controller() {
  const service = serviceMock();
  return { service, ctl: new ReleaseControlController(service as never) };
}

const calls: [string, (c: ReleaseControlController) => unknown][] = [
  [
    'admit',
    (c) =>
      c.admit(operatorReq, {
        intent_id: INTENT,
        target_tenant_id: INTENT,
        manifest: {},
      }),
  ],
  [
    'activate',
    (c) =>
      c.activate(operatorReq, {
        intent_id: INTENT,
        manifest_id: 'm-1',
        expected_prior_generation: 0,
      }),
  ],
  [
    'rollback',
    (c) =>
      c.rollback(operatorReq, {
        intent_id: INTENT,
        manifest_id: 'm-1',
        expected_prior_generation: 0,
      } as never),
  ],
  [
    'emergencyDisable',
    (c) => c.emergencyDisable(operatorReq, { intent_id: INTENT } as never),
  ],
  ['listReceipts', (c) => c.listReceipts(operatorReq, {} as never)],
];

describe('FR-015 release-control operations need their own capability, not the PLATFORM_ADMIN label', () => {
  beforeEach(() => bffValidated.mockReturnValue(true));

  it('FR-015 the grant table is empty (OWNER-GRANT-001 undecided)', () => {
    expect(TYPED_OFFLINE_GRANTS).toEqual({});
  });

  it.each(calls)(
    'FR-015 %s is denied 403 AUTH.ROLE.INSUFFICIENT for a platform_admin BFF operator',
    (name, call) => {
      const { ctl, service } = controller();
      let thrown: unknown;
      try {
        call(ctl);
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(DomainException);
      expect((thrown as DomainException).code).toBe(
        ErrorCode.AUTH_ROLE_INSUFFICIENT,
      );
      expect((thrown as DomainException).getStatus()).toBe(403);
      expect((thrown as DomainException).details).toEqual({
        capability:
          RELEASE_CONTROL_OPERATION_CAPABILITIES[
            name as keyof typeof RELEASE_CONTROL_OPERATION_CAPABILITIES
          ],
      });
      for (const fn of Object.values(service))
        expect(fn).not.toHaveBeenCalled();
    },
  );

  it.each(calls)(
    'FR-015 %s without the BFF session channel is refused before the capability check',
    (_name, call) => {
      bffValidated.mockReturnValue(false);
      const { ctl } = controller();
      expect(() => call(ctl)).toThrow(ForbiddenException);
    },
  );

  it('FR-015 each operation maps to its own release.control capability', () => {
    expect(RELEASE_CONTROL_OPERATION_CAPABILITIES).toEqual({
      admit: 'release.control.admit',
      activate: 'release.control.activate',
      rollback: 'release.control.rollback',
      emergencyDisable: 'release.control.disable',
      listReceipts: 'release.control.receipts.read',
    });
  });

  it('FR-015 no role label, wildcard or missing role set grants a capability', () => {
    for (const roles of [
      undefined,
      [],
      ['platform_admin'],
      ['super_admin', 'admin'],
      ['*'],
    ]) {
      expect(
        releaseControlCapabilityGranted(roles, 'release.control.admit'),
      ).toBe(false);
      expect(() =>
        requireReleaseControlCapability({ authorizedRoles: roles }, 'admit'),
      ).toThrow(DomainException);
    }
  });
});
