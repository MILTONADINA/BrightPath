import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  applyRestrictionTransition,
  type RestrictionTransitionInput,
} from './platform-tenant-restriction.helper';

/** feature-36 FR-022: operator-only restrict and lift; each is its own catalogued transition. */
@Injectable()
export class PlatformTenantRestrictionsService {
  constructor(private readonly prisma: PrismaService) {}

  restrict(
    tenantId: string,
    actorId: string,
    input: RestrictionTransitionInput,
  ) {
    return applyRestrictionTransition(this.prisma, {
      tenantId,
      actorId,
      input,
    });
  }

  lift(
    tenantId: string,
    restrictionId: string,
    actorId: string,
    input: RestrictionTransitionInput,
  ) {
    return applyRestrictionTransition(this.prisma, {
      tenantId,
      actorId,
      restrictionId,
      input,
    });
  }
}
