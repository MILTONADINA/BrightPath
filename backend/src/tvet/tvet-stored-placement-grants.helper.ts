/**
 * Feature 30 FR-072c: TVET placement grants from the one stored reader
 * (FR-072a). The port carries no session, so no second factor is claimed: only
 * capabilities the catalogue lists without one are answered (PROVISIONAL). An
 * assessment is granted per assessor role, which the reader cannot express, so
 * a scoped query never answers placement.assessment.record.
 */
import { Injectable } from '@nestjs/common';
import { capabilitiesHeldAt } from '../auth/role-grants/school-capability-holding.helper';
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
    const held = new Set(
      await capabilitiesHeldAt(
        query.tenantId,
        query.organizationId,
        query.actorId,
        new Date(),
        this.prisma,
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
}
