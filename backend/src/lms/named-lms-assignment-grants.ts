import { Inject, Injectable, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type {
  LmsCapabilityGrantSource,
  LmsCapabilityQuery,
} from '../common/capabilities/lms-assignment-model.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import {
  holdsForRequestActor,
  type SignedRequest,
} from './request-school-capability.helper';

/** Feature 65 FR-008: an assignment capability is a named grant at its school. */
@Injectable({ scope: Scope.REQUEST })
export class NamedLmsAssignmentGrants implements LmsCapabilityGrantSource {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REQUEST) private readonly request: SignedRequest,
  ) {}

  has(query: LmsCapabilityQuery): Promise<boolean> {
    return holdsForRequestActor(this.request, this.prisma, {
      tenantId: query.tenantId,
      organizationId: query.organizationId,
      actorId: query.userId,
      capability: query.capability,
    });
  }
}
