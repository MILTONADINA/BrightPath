import { Inject, Injectable, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { LmsQuizCapability } from '../common/capabilities/lms-quiz-model.capabilities';
import { secondFactorProven } from '../auth/role-grants/stored-school-capability.guard';
import {
  holdsForRequestActor,
  type SignedRequest,
} from '../lms/request-school-capability.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsQuizCapabilityGrantPort } from './lms-quiz-model-ports';

/**
 * Feature 71 FR-003: a quiz authoring or key capability is a named grant at the
 * school of the anchor or quiz. The key capabilities need this session's own
 * proven second factor and refuse with step-up without it.
 */
@Injectable({ scope: Scope.REQUEST })
export class NamedLmsQuizModelGrants implements LmsQuizCapabilityGrantPort {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REQUEST) private readonly request: SignedRequest,
  ) {}

  holds(
    scope: { tenantId: string; organizationId: string },
    actorUserId: string,
    capability: LmsQuizCapability,
  ): Promise<boolean> {
    return holdsForRequestActor(this.request, this.prisma, {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      actorId: actorUserId,
      capability,
      secondFactorVerified: secondFactorProven(this.request),
    });
  }
}
