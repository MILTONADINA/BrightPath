import { ForbiddenException } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Reflector } from '@nestjs/core';
import {
  DenyAllRecruitmentGrantSource,
  RecruitmentCapabilityGuard,
  RecruitmentGrantSource,
  RequireRecruitmentCapability,
} from './recruitment-capability.guard';
import { RECRUITMENT_CAPABILITIES } from '../common/capabilities/recruitment.capabilities';

// Spec: features/feature-32-recruitment.md, Data Ownership & Isolation >
// Capabilities, and CTO decision OWNER-GRANT-001: capability-gated operations
// refuse until a grant source exists; a role label creates no authority.

const SCHOOL = '0a000000-0000-4000-8000-00000000000a';

class Routes {
  @RequireRecruitmentCapability('recruitment.policy.manage')
  policy() {
    return undefined;
  }

  @RequireRecruitmentCapability('recruitment.decision.record')
  decision() {
    return undefined;
  }

  undeclared() {
    return undefined;
  }
}

function contextFor(handler: () => undefined) {
  const request = {
    user: {
      tenant_id: 'tenant-1',
      sub: '5c000000-0000-4000-8000-00000000000c',
    },
    organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
    userRoles: ['admin'],
  };
  return new ExecutionContextHost([request], Routes, handler);
}

const routes = new Routes();

describe('BPA-RECRUITMENT capability guard (OWNER-GRANT-001, deny by default)', () => {
  it('CAPABILITY: the capability vocabulary lives in one file and names the spec capabilities', () => {
    expect(RECRUITMENT_CAPABILITIES).toEqual(
      expect.arrayContaining([
        'recruitment.requisition.publish',
        'recruitment.decision.record',
        'recruitment.conversion.complete',
        'recruitment.policy.manage',
      ]),
    );
  });

  it('CAPABILITY: with no grant source bound, an admin role is still refused', async () => {
    const guard = new RecruitmentCapabilityGuard(
      new Reflector(),
      new DenyAllRecruitmentGrantSource(),
    );

    await expect(
      guard.canActivate(contextFor(routes.policy)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('CAPABILITY: a route that declares no capability is refused (fail closed)', async () => {
    const guard = new RecruitmentCapabilityGuard(
      new Reflector(),
      new DenyAllRecruitmentGrantSource(),
    );

    await expect(
      guard.canActivate(contextFor(routes.undeclared)),
    ).rejects.toThrow('Recruitment capability is required');
  });

  it('CAPABILITY: a granted capability admits only that capability', async () => {
    const grants: RecruitmentGrantSource = {
      capabilitiesOf: () => Promise.resolve(['recruitment.policy.manage']),
    };
    const guard = new RecruitmentCapabilityGuard(new Reflector(), grants);

    await expect(guard.canActivate(contextFor(routes.policy))).resolves.toBe(
      true,
    );
    await expect(
      guard.canActivate(contextFor(routes.decision)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
