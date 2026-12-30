/**
 * INV-AUTHZ-153 (SEC-054): SecurityKeysCapabilityGuard decides authority before
 * the ValidationPipe reads a body. Unit companion of the guard: the admitting
 * path (a principal holding the handler's catalogue capability) and each
 * refusal (no capability metadata, no grant, no tenant, no subject).
 */
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  RequiresSecurityKeysCapability,
  SecurityKeysCapabilityGuard,
} from './security-keys-capability.guard';

// Synthetic grant: the real catalogue is empty until OWNER-GRANT-001, so only
// the grant lookup is replaced; the guard and the helper are the real ones.
jest.mock(
  '../common/capabilities/security-keys-supply-chain.capabilities',
  () => ({
    ...jest.requireActual(
      '../common/capabilities/security-keys-supply-chain.capabilities',
    ),
    holdsSecurityKeysCapability: (
      principal: string | undefined,
      capability: string,
    ) =>
      principal === 'operator-with-grant' &&
      capability === 'security.keys.rotate.request',
  }),
);

const TENANT = '11111111-1111-4111-8111-111111111111';

class Routes {
  @RequiresSecurityKeysCapability('security.keys.rotate.request')
  rotate() {
    return 'rotated';
  }

  @RequiresSecurityKeysCapability('security.keys.rotate.approve')
  approve() {
    return 'approved';
  }

  undeclared() {
    return 'no metadata';
  }
}

function contextFor(
  handler: (...args: never[]) => unknown,
  user: Record<string, unknown> | undefined,
): ExecutionContextHost {
  return new ExecutionContextHost([{ user }, {}], Routes, handler);
}

function refusal(run: () => unknown): DomainException | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  return undefined;
}

describe('SecurityKeysCapabilityGuard (INV-AUTHZ-153)', () => {
  const guard = new SecurityKeysCapabilityGuard(new Reflector());
  const holder = {
    sub: 'operator-with-grant',
    tenant_id: TENANT,
    sessionId: 's-1',
  };

  it('admits a principal that holds the capability the handler declares', () => {
    expect(guard.canActivate(contextFor(Routes.prototype.rotate, holder))).toBe(
      true,
    );
  });

  it('refuses the same principal on a handler that needs a capability it does not hold', () => {
    const error = refusal(() =>
      guard.canActivate(contextFor(Routes.prototype.approve, holder)),
    );
    expect(error?.code).toBe(ErrorCode.SECURITY_CAPABILITY_DENIED);
  });

  it('refuses a handler that declares no capability (deny by default)', () => {
    const error = refusal(() =>
      guard.canActivate(contextFor(Routes.prototype.undeclared, holder)),
    );
    expect(error?.code).toBe(ErrorCode.SECURITY_CAPABILITY_DENIED);
  });

  it('refuses a principal without the grant', () => {
    const error = refusal(() =>
      guard.canActivate(
        contextFor(Routes.prototype.rotate, {
          ...holder,
          sub: 'learner-without-grant',
        }),
      ),
    );
    expect(error?.code).toBe(ErrorCode.SECURITY_CAPABILITY_DENIED);
  });

  it('refuses a request without a tenant or without a subject', () => {
    for (const user of [
      { ...holder, tenant_id: undefined },
      { ...holder, sub: undefined },
      undefined,
    ]) {
      const error = refusal(() =>
        guard.canActivate(contextFor(Routes.prototype.rotate, user)),
      );
      expect(error?.code).toBe(ErrorCode.SECURITY_CAPABILITY_DENIED);
    }
  });
});
