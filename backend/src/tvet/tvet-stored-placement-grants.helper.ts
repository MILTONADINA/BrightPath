/**
 * Feature 30 FR-072c: TVET placement grants from the one stored reader
 * (FR-072a). The port carries no session, so no second factor is claimed: only
 * capabilities the catalogue lists without one are answered (PROVISIONAL). An
 * assessment is granted per assessor role, which the reader cannot express, so
 * a scoped query never answers placement.assessment.record.
 */
import { Injectable } from '@nestjs/common';
import {
  capabilitiesHeldAt,
  holdsCapability,
} from '../auth/role-grants/school-capability-holding.helper';
import { sessionFactorProven } from '../auth/role-grants/session-second-factor';
import {
  TVET_PLACEMENT_CAPABILITIES,
  type TvetPlacementCapability,
} from '../common/capabilities/tvet-placement.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import {
  PlacementGrantSource,
  type PlacementGrantQuery,
} from './tvet-placement-capability.guard';

@Injectable()
export class StoredPlacementGrantSource extends PlacementGrantSource {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async granted(
    query: PlacementGrantQuery,
  ): Promise<readonly TvetPlacementCapability[]> {
    const now = new Date();
    const proven = sessionFactorProven(query.actorId);
    const held = new Set(
      await capabilitiesHeldAt(
        query.tenantId,
        query.organizationId,
        query.actorId,
        now,
        this.prisma,
        proven,
      ),
    );
    return TVET_PLACEMENT_CAPABILITIES.filter(
      (capability) =>
        held.has(capability) &&
        !(
          query.scope !== undefined &&
          capability === 'placement.assessment.record'
        ),
    );
  }

  /** The list leaves out what needs a factor; the one id asks for it. */
  async requireFactor(
    query: PlacementGrantQuery,
    capability: TvetPlacementCapability,
  ): Promise<void> {
    await holdsCapability(
      query.tenantId,
      query.organizationId,
      capability,
      query.actorId,
      new Date(),
      this.prisma,
      sessionFactorProven(query.actorId),
    );
  }
}
