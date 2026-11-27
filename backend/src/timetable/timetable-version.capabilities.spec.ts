import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TIMETABLE_CAPABILITY,
  TIMETABLE_CAPABILITY_GRANTS_DENY_ALL,
  TIMETABLE_CATALOGUE_OPERATION_ID,
  TIMETABLE_FOUR_OPERATIONS,
  TIMETABLE_OPERATION_EFFECT,
  type TimetableCapability,
  type TimetableCapabilityGrants,
} from '../common/capabilities/timetable.capabilities';
import { UserRole } from '../auth/roles.decorator';
import {
  RequireTimetableCapability,
  TIMETABLE_CAPABILITY_KEY,
  TimetableCapabilityGuard,
} from './timetable-capability.guard';
import { TimetableVersionDraftController } from './timetable-version-draft.controller';
import { TimetableVersionExceptionController } from './timetable-version-exception.controller';
import { TimetableVersionPublishController } from './timetable-version-publish.controller';
import { TimetableVersionViewController } from './timetable-version-view.controller';
import { TimetableVersionWithdrawController } from './timetable-version-withdraw.controller';
import { TIMETABLE_MUTATION_THROTTLE } from './timetable-version-api.decorator';

// Each actor holds exactly ONE capability, so a pass/deny below proves independence.
const grants: TimetableCapabilityGrants = {
  ...TIMETABLE_CAPABILITY_GRANTS_DENY_ALL,
  [TIMETABLE_CAPABILITY.DRAFT]: [UserRole.DEPUTY_ACADEMICS],
  [TIMETABLE_CAPABILITY.PUBLISH]: [UserRole.PRINCIPAL],
  [TIMETABLE_CAPABILITY.VIEW]: [UserRole.TEACHER],
  [TIMETABLE_CAPABILITY.WITHDRAW]: [UserRole.REGISTRAR],
};

function contextFor(
  capability: TimetableCapability | undefined,
  rows: { role: string; organization_id: string | null }[],
) {
  const request = { authorizedRoleRows: rows } as Record<string, unknown>;
  const handler = () => undefined;
  if (capability) RequireTimetableCapability(capability)(handler);
  const context = {
    getHandler: () => handler,
    getClass: () => class Unused {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

function run(
  g: TimetableCapabilityGrants,
  capability: TimetableCapability | undefined,
  role: string,
) {
  const guard = new TimetableCapabilityGuard(new Reflector(), g);
  const { context, request } = contextFor(capability, [
    { role, organization_id: 'school-1' },
  ]);
  return { allowed: guard.canActivate(context), request };
}

const denied = (fn: () => unknown) => {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.TIMETABLE_CAPABILITY_DENIED,
    );
    return true;
  }
  return false;
};

describe('FR-010 four independent operations with separate catalogue ids, actors and effects', () => {
  it('FR-010 gives draft, publish, view and withdraw distinct catalogue ids and effects', () => {
    const ids = TIMETABLE_FOUR_OPERATIONS.map(
      (c) => TIMETABLE_CATALOGUE_OPERATION_ID[c],
    );
    const effects = TIMETABLE_FOUR_OPERATIONS.map(
      (c) => TIMETABLE_OPERATION_EFFECT[c],
    );
    expect(new Set(ids).size).toBe(4);
    expect(new Set(effects).size).toBe(4);
    expect(ids).toEqual([
      'BP-TIMETABLE-DRAFT-001',
      'BP-TIMETABLE-PUBLISH-001',
      'BP-TIMETABLE-VIEW-001',
      'BP-TIMETABLE-WITHDRAW-001',
    ]);
  });

  it('FR-010 each actor passes only the operation it holds', () => {
    expect(Array.from(TIMETABLE_FOUR_OPERATIONS).length).toBeGreaterThan(0);
    for (const capability of TIMETABLE_FOUR_OPERATIONS) {
      const holders = [
        [TIMETABLE_CAPABILITY.DRAFT, UserRole.DEPUTY_ACADEMICS],
        [TIMETABLE_CAPABILITY.PUBLISH, UserRole.PRINCIPAL],
        [TIMETABLE_CAPABILITY.VIEW, UserRole.TEACHER],
        [TIMETABLE_CAPABILITY.WITHDRAW, UserRole.REGISTRAR],
      ] as const;
      for (const [held, role] of holders) {
        if (held === capability) {
          expect(run(grants, capability, role).allowed).toBe(true);
        } else {
          expect(denied(() => run(grants, capability, role))).toBe(true);
        }
      }
    }
  });

  it('FR-010 shipped grants are deny-by-default: no role holds any timetable capability', () => {
    expect(Object.values(TIMETABLE_CAPABILITY).length).toBeGreaterThan(0);
    for (const capability of Object.values(TIMETABLE_CAPABILITY)) {
      expect(
        denied(() =>
          run(TIMETABLE_CAPABILITY_GRANTS_DENY_ALL, capability, UserRole.ADMIN),
        ),
      ).toBe(true);
    }
  });

  it('FR-010 a route with no declared capability is refused and a rank or label never grants', () => {
    expect(denied(() => run(grants, undefined, UserRole.PRINCIPAL))).toBe(true);
    expect(
      denied(() => run(grants, TIMETABLE_CAPABILITY.PUBLISH, UserRole.ADMIN)),
    ).toBe(true);
  });

  it('FR-010 narrows the school scope to the schools of the rows that hold the capability', () => {
    const guard = new TimetableCapabilityGuard(new Reflector(), grants);
    const { context, request } = contextFor(TIMETABLE_CAPABILITY.PUBLISH, [
      { role: UserRole.PRINCIPAL, organization_id: 'school-1' },
      { role: UserRole.TEACHER, organization_id: 'school-2' },
    ]);
    expect(guard.canActivate(context)).toBe(true);
    expect(request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: ['school-1'],
    });
  });

  it('FR-010 every route declares its own capability metadata (draft, publish, view, withdraw, exception)', () => {
    const cap = (target: object, key?: string) =>
      Reflect.getMetadata(
        TIMETABLE_CAPABILITY_KEY,
        key ? (target as Record<string, object>)[key] : target,
      );
    expect(cap(TimetableVersionDraftController)).toBe(
      TIMETABLE_CAPABILITY.DRAFT,
    );
    expect(cap(TimetableVersionPublishController)).toBe(
      TIMETABLE_CAPABILITY.PUBLISH,
    );
    expect(cap(TimetableVersionWithdrawController)).toBe(
      TIMETABLE_CAPABILITY.WITHDRAW,
    );
    expect(cap(TimetableVersionExceptionController)).toBe(
      TIMETABLE_CAPABILITY.EXCEPTION,
    );
    expect(cap(TimetableVersionViewController.prototype, 'current')).toBe(
      TIMETABLE_CAPABILITY.VIEW,
    );
    expect(
      cap(TimetableVersionViewController.prototype, 'utilizationReport'),
    ).toBe(TIMETABLE_CAPABILITY.UTILIZATION);
  });
});

describe('FR-019 per-principal rate limits and slot bounds', () => {
  const limitKey = (name: string, kind: 'LIMIT' | 'TTL') =>
    `THROTTLER:${kind}${name}`;

  it('FR-019 publish, withdraw and exception recording carry the shared medium-tier throttle', () => {
    const handlers = [
      TimetableVersionPublishController.prototype.publish,
      TimetableVersionWithdrawController.prototype.withdraw,
      TimetableVersionExceptionController.prototype.record,
    ];
    for (const handler of handlers) {
      expect(Reflect.getMetadata(limitKey('medium', 'LIMIT'), handler)).toBe(
        TIMETABLE_MUTATION_THROTTLE.medium.limit,
      );
      expect(Reflect.getMetadata(limitKey('medium', 'TTL'), handler)).toBe(
        TIMETABLE_MUTATION_THROTTLE.medium.ttl,
      );
    }
  });
});
