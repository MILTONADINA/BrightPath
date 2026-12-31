import { Inject, Injectable, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { LmsQuizJourneyCapability } from '../common/capabilities/lms-quiz-journey.capabilities';
import { secondFactorProven } from '../auth/role-grants/stored-school-capability.guard';
import {
  holdsForRequestActor,
  type SignedRequest,
} from '../lms/request-school-capability.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  LmsQuizCapabilityGrants,
  LmsQuizJourneyScope,
} from './lms-quiz-journey-ports';

/** Feature 70 FR-003: a quiz staff capability is a named grant at the school. */
@Injectable({ scope: Scope.REQUEST })
export class NamedLmsQuizJourneyGrants implements LmsQuizCapabilityGrants {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REQUEST) private readonly request: SignedRequest,
  ) {}

  holds(
    scope: LmsQuizJourneyScope,
    userId: string,
    capability: LmsQuizJourneyCapability,
  ): Promise<boolean> {
    return holdsForRequestActor(this.request, this.prisma, {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      actorId: userId,
      capability,
      secondFactorVerified: secondFactorProven(this.request),
    });
  }
}
