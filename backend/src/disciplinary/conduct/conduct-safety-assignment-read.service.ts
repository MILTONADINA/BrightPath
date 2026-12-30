import { ForbiddenException, Injectable } from '@nestjs/common';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { ConductSafetyAssignmentListQueryDto } from './conduct-safety-assignment-read.dto';

/**
 * Feature 60 FR-023 (PROVISIONAL): the safety and retention assignments of one
 * school, ended ones included, are read only by a person the school has named
 * for safety appointments. The live nomination is the sole authority.
 */
@Injectable()
export class ConductSafetyAssignmentReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly named: NamedApproverService,
  ) {}

  async list(
    reader: { tenantId: string; userId: string },
    organizationId: string,
    query: ConductSafetyAssignmentListQueryDto,
  ) {
    const admitted = await this.named.isNamedApprover(
      organizationId,
      'conduct.safety_appointments',
      reader.userId,
    );
    if (!admitted) {
      throw new ForbiddenException({ code: 'CONDUCT.APPROVER.NOT_NAMED' });
    }
    const limit = query.limit ?? 20;
    const rows = await this.prisma.conduct_safety_assignments.findMany({
      where: {
        tenant_id: reader.tenantId,
        organization_id: organizationId,
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      select: {
        id: true,
        organization_id: true,
        user_id: true,
        capability: true,
        granted_by: true,
        granted_at: true,
        revoked_at: true,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const data = rows.slice(0, limit);
    return {
      data,
      nextCursor: rows.length > limit ? data[data.length - 1].id : null,
    };
  }
}
