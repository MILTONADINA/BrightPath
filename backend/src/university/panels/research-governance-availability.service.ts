import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import {
  namedApproverRefused,
  schoolNamedApprover,
} from '../../approver-grants/named-approver-check.helper';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import { admittedBeyondBaseline } from '../../release-authority/signed-profile-opens.helper';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';

const ROUTE = '/api/v1/university/governance/research-decisions';

const LIFECYCLES = {
  panel: {
    family: 'university.research_panels',
    operation: `backend:POST ${ROUTE}/appointments`,
    code: 'RESEARCH_PANEL_LIFECYCLE_NOT_AVAILABLE',
    message:
      'Panel appointment and ending are not available in this release of the service.',
  },
  capability: {
    family: 'university.research_capabilities',
    operation: `backend:POST ${ROUTE}/capability-issues`,
    code: 'RESEARCH_CAPABILITY_LIFECYCLE_NOT_AVAILABLE',
    message:
      'Research capability issuance and revocation are not available in this release of the service.',
  },
} as const;
type Lifecycle = keyof typeof LIFECYCLES;

export interface GovernanceAvailability {
  status: 'available' | 'not_available';
  code?: string;
  message?: string;
  next_action?: 'invite_and_name_approver';
  family?: string;
}

/**
 * J016/J017: tells a screen whether this person can issue in this school. It
 * asks the two things the write asks, the release decision for the route and
 * the school-named approver grant, and it grants nothing itself.
 */
@Injectable()
export class ResearchGovernanceAvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moduleRef: ModuleRef,
  ) {}

  panelAvailability(
    context: UniversityAuthorizationContext,
    organizationId: string,
  ) {
    return this.availability('panel', context, organizationId);
  }

  capabilityAvailability(
    context: UniversityAuthorizationContext,
    organizationId: string,
  ) {
    return this.availability('capability', context, organizationId);
  }

  requirePanelLifecycle(
    context: UniversityAuthorizationContext,
    organizationId: string,
  ) {
    return this.require('panel', context, organizationId);
  }

  requireCapabilityLifecycle(
    context: UniversityAuthorizationContext,
    organizationId: string,
  ) {
    return this.require('capability', context, organizationId);
  }

  private async require(
    lifecycle: Lifecycle,
    context: UniversityAuthorizationContext,
    organizationId: string,
  ): Promise<void> {
    const answer = await this.availability(lifecycle, context, organizationId);
    if (answer.status === 'available') return;
    if (
      answer.code === 'APPROVER_NOT_NAMED' ||
      answer.code === 'APPROVER_NOT_NAMED_YET'
    ) {
      namedApproverRefused(answer.code, LIFECYCLES[lifecycle].family);
    }
    throw new ServiceUnavailableException(answer);
  }

  private async availability(
    lifecycle: Lifecycle,
    context: UniversityAuthorizationContext,
    organizationId: string,
  ): Promise<GovernanceAvailability> {
    assertScopeCoversOrganization(context.organizationScope, organizationId);
    const { family, operation, code, message } = LIFECYCLES[lifecycle];
    if (!(await this.released(operation))) {
      return { status: 'not_available', code, message };
    }
    const approver = await schoolNamedApprover(this.prisma, {
      tenantId: context.tenantId,
      organizationId,
      personId: context.userId,
      family,
      at: new Date(),
    });
    if (approver.grant) return { status: 'available' };
    return approver.code === 'APPROVER_NOT_NAMED_YET'
      ? {
          status: 'not_available',
          code: approver.code,
          message: 'No approver named yet',
          next_action: 'invite_and_name_approver',
          family,
        }
      : {
          status: 'not_available',
          code: approver.code,
          message: 'Named approver required',
        };
  }

  /** Fails closed: no gate, no disable state or any error means not released. */
  private async released(operation: string): Promise<boolean> {
    try {
      const disable = this.moduleRef.get(ReleaseDisableStateService, {
        strict: false,
      });
      if (await disable.isDisabled()) return false;
    } catch {
      return false;
    }
    return admittedBeyondBaseline(this.moduleRef, operation);
  }
}
