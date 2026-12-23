import { Injectable, Logger } from '@nestjs/common';
import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';
import {
  ICT_CAPABILITY,
  type IctGrantRow,
  type IctGrantSource,
} from '../../common/capabilities/ict-support.capabilities';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * The capabilities the ticket desk asks for (and the device count of its
 * dashboard). None needs a second factor; the other ICT modules keep their own
 * source.
 */
const TICKET_DESK_CAPABILITIES = [
  ICT_CAPABILITY.TICKET_READ,
  ICT_CAPABILITY.TICKET_ASSIGN,
  ICT_CAPABILITY.TICKET_CLOSE,
  ICT_CAPABILITY.INVENTORY_READ,
] as const;

const CANDIDATE_CAP = 200;

/**
 * Feature 30 FR-073: the ticket desk's ICT grants are the stored named school
 * grants. The candidate read only finds where to ask; every school is decided
 * by the one reader, which requires a live staff member of that school and a
 * grant in its window that no revocation has ended. No row is ever
 * tenant-wide.
 */
@Injectable()
export class StoredIctGrantSource implements IctGrantSource {
  private readonly logger = new Logger('IctGrants');

  constructor(private readonly prisma: PrismaService) {}

  async listGrants(
    tenantId: string,
    actorId: string,
  ): Promise<readonly IctGrantRow[]> {
    if (!tenantId || !actorId) return [];
    const candidates = await this.prisma.access_grants.findMany({
      where: {
        tenant_id: tenantId,
        principal_id: actorId,
        scope_kind: 'SCHOOL',
        role: null,
        delegable: false,
        status: 'ACTIVE',
        OR: TICKET_DESK_CAPABILITIES.map((capability) => ({
          operations: { has: capability },
        })),
      },
      select: { organization_id: true, operations: true },
      orderBy: { id: 'asc' },
      take: CANDIDATE_CAP + 1,
    });
    // A read cut short decides nothing: no school is asked.
    if (candidates.length > CANDIDATE_CAP) {
      this.logger.warn('ict grant candidates over the cap');
      return [];
    }
    const now = new Date();
    const granted: IctGrantRow[] = [];
    for (const capability of TICKET_DESK_CAPABILITIES) {
      const schools = new Set(
        candidates
          .filter((row) => row.operations.includes(capability))
          .map((row) => row.organization_id),
      );
      for (const organizationId of schools) {
        if (!organizationId) continue;
        const held = await holdsCapability(
          tenantId,
          organizationId,
          capability,
          actorId,
          now,
          this.prisma,
        );
        if (held) granted.push({ capability, organization_id: organizationId });
      }
    }
    return granted;
  }
}
