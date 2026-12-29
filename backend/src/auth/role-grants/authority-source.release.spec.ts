import { ExecutionContext, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CommercialOfferController } from '../../tenancy-lifecycle/commercial-offer.controller';
import { EntitlementSuspensionController } from '../../tenancy-lifecycle/entitlement-suspension.controller';
import { LifecycleTimelineController } from '../../tenancy-lifecycle/lifecycle-timeline.controller';
import { SchoolArchiveController } from '../../tenancy-lifecycle/school-archive.controller';
import { SchoolCreateController } from '../../tenancy-lifecycle/school-create.controller';
import { SchoolMoveController } from '../../tenancy-lifecycle/school-move.controller';
import { SchoolRenameController } from '../../tenancy-lifecycle/school-rename.controller';
import { StaffTransferController } from '../../tenancy-lifecycle/staff-transfer.controller';
import { TenantCancellationController } from '../../tenancy-lifecycle/tenant-cancellation.controller';
import { TenantSubscriptionTermsController } from '../../tenancy-lifecycle/tenant-subscription-terms.controller';
import { DeletionPlanController } from '../../platform/tenant-lifecycle/deletion-plan.controller';
import { DomainClaimController } from '../../platform/tenant-lifecycle/domain-claim.controller';
import { SlugClaimController } from '../../platform/tenant-lifecycle/slug-claim.controller';
import { OpsSignalsController } from '../../cohort-profiles/ops-signals.controller';
import { ProfileClaimsController } from '../../cohort-profiles/profile-claims.controller';
import { ProfileEvidenceController } from '../../cohort-profiles/profile-evidence.controller';
import { CohortProfileReleaseControlController } from '../../cohort-profiles/release-control.controller';
import { UniversityResearchDefenceController } from '../../university/university-research-defence.controller';
import { UniversityResearchEthicsController } from '../../university/university-research-ethics.controller';
import { UniversityResearchExaminerController } from '../../university/university-research-examiner.controller';
import { UniversityResearchGrantsController } from '../../university/university-research-grants.controller';
import { UniversityResearchResultController } from '../../university/university-research-result.controller';
import { UniversityResearchReviewReceiptController } from '../../university/university-research-review-receipt.controller';
import { UniversityResearchSupervisionReadController } from '../../university/university-research-supervision-read.controller';
import { UniversityResearchSupervisorController } from '../../university/university-research-supervisor.controller';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { authorityWorld, NOW } from './authority-source.world.spec-helper';

/**
 * Feature 30 AS-AC6 (FR-047). Proven for the guard with no release admitter or
 * authority gate bound; with one bound, the catalogue decides per operation.
 */
const CONTROLLERS = [
  CommercialOfferController,
  EntitlementSuspensionController,
  LifecycleTimelineController,
  SchoolArchiveController,
  SchoolCreateController,
  SchoolMoveController,
  SchoolRenameController,
  StaffTransferController,
  TenantCancellationController,
  TenantSubscriptionTermsController,
  DeletionPlanController,
  DomainClaimController,
  SlugClaimController,
  OpsSignalsController,
  ProfileClaimsController,
  ProfileEvidenceController,
  CohortProfileReleaseControlController,
  UniversityResearchDefenceController,
  UniversityResearchEthicsController,
  UniversityResearchExaminerController,
  UniversityResearchGrantsController,
  UniversityResearchResultController,
  UniversityResearchReviewReceiptController,
  UniversityResearchSupervisorController,
  UniversityResearchSupervisionReadController,
];

type Handler = (...args: unknown[]) => unknown;

const ROUTES = CONTROLLERS.flatMap((controller) => {
  const prototype: object = controller.prototype;
  return Object.getOwnPropertyNames(prototype).flatMap((name) => {
    // The class itself carries the controller path; it is not a route.
    if (name === 'constructor') return [];
    const handler = Object.getOwnPropertyDescriptor(prototype, name)
      ?.value as Handler;
    if (typeof handler !== 'function') return [];
    if (Reflect.getMetadata('path', handler) === undefined) return [];
    return [[`${controller.name}.${name}`, controller, handler] as const];
  });
});

function context(controller: object, handler: Handler): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => controller,
  } as ExecutionContext;
}

describe('AS-AC6 release runtime refuses until the catalogue admits', () => {
  const before = process.env.NODE_ENV;
  beforeAll(() => {
    process.env.NODE_ENV = 'production';
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => {
    process.env.NODE_ENV = before;
    jest.restoreAllMocks();
  });

  it('reads the handlers of every asserting controller', () => {
    expect(ROUTES.length).toBeGreaterThanOrEqual(CONTROLLERS.length);
  });

  it.each(ROUTES)('refuses %s', (_name, controller, handler) => {
    const guard = new ReleaseAdmissionGuard(new Reflector());
    expect(() => guard.canActivate(context(controller, handler))).toThrow();
  });
});

describe('AS-AC6 a source denial names no one (FR-047)', () => {
  it('logs the capability and a closed reason only', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const world = authorityWorld();
    await world.resolver.decide({
      capability: 'school.create',
      personId: 'person-secret',
      tenantId: 'tenant-secret',
      schoolId: 'school-secret',
    });
    await world.resolver.decide({
      capability: 'caller-secret',
      personId: 'person-secret',
    });
    expect(warn.mock.calls).toEqual([
      [
        'authority_source_denied_total{capability=school.create,reason=NOT_TENANT_OWNER}',
      ],
      [
        'authority_source_denied_total{capability=unmapped,reason=CAPABILITY_NOT_MAPPED}',
      ],
    ]);
    warn.mockRestore();
  });

  it('refuses when a port fails', async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.useFakeTimers({ now: NOW });
    const world = authorityWorld();
    world.profiles.findFirst.mockRejectedValue(new Error('unreachable'));
    world.grant('saas.suspend');
    await expect(world.ask('saas.suspend', 'op-1')).resolves.toEqual({
      granted: false,
      reason: 'SOURCE_UNAVAILABLE',
    });
    jest.useRealTimers();
    jest.restoreAllMocks();
  });
});
