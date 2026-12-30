import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import {
  type AuthorityActor,
  INSTITUTION_AUTHORITY_OPERATIONS as OPS,
  assertLeafAuthority,
  AUTHORITY_SCHEMA,
} from '../common/capabilities/institution-model-authority.capabilities';
import {
  SELECT,
  createStaffAssignment,
  project,
  revokeStaffAssignment,
} from './organization-staff-assignments-transitions.helper';
import {
  InstitutionModelLeafPageQueryDto,
  InstitutionModelRevocationDto,
  InstitutionModelStaffAssignmentCreateDto,
} from './dto/organization-authority.dto';

/**
 * FR-010: a staff-to-leaf assignment is one effective-dated authorized
 * transition. Group directory presence (a staff row anywhere in the tenant)
 * only proves the person exists; it grants nothing. Only an unrevoked
 * assignment whose window covers "now" permits its exact operation in its
 * exact leaf (see assertCurrentAssignment), never a third leaf.
 */
@Injectable()
export class OrganizationStaffAssignmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    actor: AuthorityActor,
    dto: InstitutionModelStaffAssignmentCreateDto,
  ) {
    return createStaffAssignment(this.prisma, actor, dto);
  }

  async revoke(
    actor: AuthorityActor,
    id: string,
    dto: InstitutionModelRevocationDto,
  ) {
    return revokeStaffAssignment(this.prisma, actor, id, dto);
  }

  async list(actor: AuthorityActor, query: InstitutionModelLeafPageQueryDto) {
    const leaf = query.organization_id;
    const limit = query.limit ?? 25;
    return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
      await assertLeafAuthority(
        this.prisma,
        actor,
        leaf,
        OPS.STAFF_ASSIGNMENT_READ,
      );
      const where = { tenant_id: actor.tenantId, organization_id: leaf };
      const [rows, total] = await Promise.all([
        this.prisma.staff_leaf_assignments.findMany({
          where: {
            ...where,
            ...(query.after ? { id: { gt: query.after } } : {}),
          },
          select: SELECT,
          orderBy: { id: 'asc' },
          take: limit + 1,
        }),
        this.prisma.staff_leaf_assignments.count({ where }),
      ]);
      const page = toIdCursorPage(rows, limit, total);
      return { data: page.data.map(project), meta: page.meta };
    });
  }
}
