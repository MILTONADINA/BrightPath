import { ForbiddenException, type Type } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import {
  RECRUITMENT_CAPABILITIES,
  type RecruitmentCapability,
} from '../common/capabilities/recruitment.capabilities';
import { RecruitmentAppealsController } from './recruitment-appeals.controller';
import { RecruitmentApplicationVersionsController } from './recruitment-application-versions.controller';
import { RecruitmentApplicationsController } from './recruitment-applications.controller';
import { RecruitmentAssessmentsController } from './recruitment-assessments.controller';
import {
  DenyAllRecruitmentGrantSource,
  RECRUITMENT_CAPABILITY_KEY,
  RecruitmentCapabilityGuard,
  RecruitmentGrantSource,
} from './recruitment-capability.guard';
import { RecruitmentChecksController } from './recruitment-checks.controller';
import { RecruitmentConversionController } from './recruitment-conversion.controller';
import { RecruitmentDecisionsController } from './recruitment-decisions.controller';
import { RecruitmentDeliveriesController } from './recruitment-deliveries.controller';
import { RecruitmentOfferReadsController } from './recruitment-offer-reads.controller';
import { RecruitmentOffersController } from './recruitment-offers.controller';
import { RecruitmentPoliciesController } from './recruitment-policies.controller';
import { RecruitmentRequisitionReviewController } from './recruitment-requisition-review.controller';
import { RecruitmentRequisitionsController } from './recruitment-requisitions.controller';

// Spec: features/feature-32-recruitment.md, Data Ownership & Isolation >
// Capabilities, and CTO decision OWNER-GRANT-001. Every recruitment route sits
// behind the capability guard, names exactly one capability from the single
// vocabulary file, and refuses while no grant source exists. A role label does
// not substitute for a capability.

const CONTROLLERS: Array<Type<unknown>> = [
  RecruitmentPoliciesController,
  RecruitmentRequisitionsController,
  RecruitmentRequisitionReviewController,
  RecruitmentApplicationsController,
  RecruitmentApplicationVersionsController,
  RecruitmentChecksController,
  RecruitmentAppealsController,
  RecruitmentDecisionsController,
  RecruitmentAssessmentsController,
  RecruitmentOffersController,
  RecruitmentOfferReadsController,
  RecruitmentDeliveriesController,
  RecruitmentConversionController,
];

type Handler = () => unknown;

function routesOf(controller: Type<unknown>): Array<{
  controller: string;
  name: string;
  handler: Handler;
}> {
  const prototype = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(prototype)
    .filter((name) => name !== 'constructor')
    .map((name) => ({ name, handler: prototype[name] as Handler }))
    .filter(({ handler }) => Reflect.hasMetadata(PATH_METADATA, handler))
    .map((route) => ({
      ...route,
      controller: controller.prototype.constructor.name,
    }));
}

const ROUTES = CONTROLLERS.flatMap(routesOf);
const reflector = new Reflector();

function capabilityOf(
  controller: Type<unknown>,
  handler: Handler,
): RecruitmentCapability | undefined {
  return reflector.getAllAndOverride<RecruitmentCapability | undefined>(
    RECRUITMENT_CAPABILITY_KEY,
    [handler, controller],
  );
}

describe('BPA-RECRUITMENT routes are capability-gated and deny by default (OWNER-GRANT-001)', () => {
  it('CAPABILITY: the recruitment module exposes its routes', () => {
    expect(ROUTES.length).toBeGreaterThanOrEqual(30);
  });

  it('CAPABILITY: every route names exactly one capability from the single vocabulary file', () => {
    const missing = CONTROLLERS.flatMap((controller) =>
      routesOf(controller)
        .filter(({ handler }) => {
          const capability = capabilityOf(controller, handler);
          return !capability || !RECRUITMENT_CAPABILITIES.includes(capability);
        })
        .map(({ controller: name, name: route }) => `${name}.${route}`),
    );

    expect(missing).toEqual([]);
  });

  it('CAPABILITY: with no grant source bound, every route refuses even for an admin role', async () => {
    const guard = new RecruitmentCapabilityGuard(
      reflector,
      new DenyAllRecruitmentGrantSource(),
    );
    const request = {
      user: {
        tenant_id: 'tenant-1',
        sub: '5c000000-0000-4000-8000-00000000000c',
      },
      organizationScope: {
        tenantWide: false,
        organizationIds: ['0a000000-0000-4000-8000-00000000000a'],
      },
      userRoles: ['admin'],
    };

    expect(Array.from(CONTROLLERS).length).toBeGreaterThan(0);
    for (const controller of CONTROLLERS) {
      for (const { handler } of routesOf(controller)) {
        const context = new ExecutionContextHost(
          [request],
          controller,
          handler,
        );
        await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
          ForbiddenException,
        );
      }
    }
  });

  it('CAPABILITY: granting a route its own capability admits it and no other route', async () => {
    const [first] = ROUTES;
    const owner = CONTROLLERS.find(
      (c) => c.prototype.constructor.name === first.controller,
    );
    if (!owner) throw new Error('controller missing');
    const needed = capabilityOf(owner, first.handler);
    const grants: RecruitmentGrantSource = {
      capabilitiesOf: () => Promise.resolve(needed ? [needed] : []),
    };
    const guard = new RecruitmentCapabilityGuard(reflector, grants);
    const request = {
      user: {
        tenant_id: 'tenant-1',
        sub: '5c000000-0000-4000-8000-00000000000c',
      },
      organizationScope: {
        tenantWide: false,
        organizationIds: ['0a000000-0000-4000-8000-00000000000a'],
      },
    };

    await expect(
      guard.canActivate(
        new ExecutionContextHost([request], owner, first.handler),
      ),
    ).resolves.toBe(true);
    const other = ROUTES.find(
      ({ controller, handler }) =>
        capabilityOf(
          CONTROLLERS.find(
            (c) => c.prototype.constructor.name === controller,
          ) ?? owner,
          handler,
        ) !== needed,
    );
    if (!other) throw new Error('every route shares one capability');
    const otherOwner = CONTROLLERS.find(
      (c) => c.prototype.constructor.name === other.controller,
    );
    if (!otherOwner) throw new Error('controller missing');
    await expect(
      guard.canActivate(
        new ExecutionContextHost([request], otherOwner, other.handler),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
