import { Inject, Injectable, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { LmsOfflineCapabilityId } from '../common/capabilities/lms-offline.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import {
  holdsForRequestActor,
  type SignedRequest,
} from './request-school-capability.helper';

/**
 * Source of LMS offline capabilities (feature 69 FR-013): a named grant at the
 * school, read by the one reader of feature 30. A role label creates no
 * authority. An id with no holder, or a person's own right, is not in the
 * catalogue, so it is answered no here.
 */
@Injectable({ scope: Scope.REQUEST })
export class LmsOfflineCapabilityService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REQUEST) private readonly request: SignedRequest,
  ) {}

  has(
    tenantId: string,
    organizationId: string,
    actorId: string,
    capability: LmsOfflineCapabilityId,
  ): Promise<boolean> {
    return holdsForRequestActor(this.request, this.prisma, {
      tenantId,
      organizationId,
      actorId,
      capability,
    });
  }
}
