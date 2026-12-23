import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { PrismaService } from '../prisma/prisma.service';
import { APPROVER_OPERATION_PREFIX } from './approver-families';
import { liveNominationsOf } from './approver-grants-read.helper';
import { readingTime } from './approver-nominations-read.helper';
import type { OwnApproverNominationListDto } from './dto/approver-own-nominations.dto';

/** Feature 30 FR-091: the session's own live nominations. Grants nothing. */
@Injectable()
export class ApproverOwnNominationsService {
  constructor(private readonly prisma: PrismaService) {}

  async mine(req: AuthenticatedRequest): Promise<OwnApproverNominationListDto> {
    const user = req.user;
    const tenantId = user?.tenant_id;
    const personId = user?.sub;
    if (
      !tenantId ||
      !personId ||
      user.actorSub ||
      user.impersonationSessionId
    ) {
      new Logger('ApproverGrants').warn('own nominations denied');
      throw new ForbiddenException({ code: 'APPROVER_NOT_NAMED' });
    }
    const at = await readingTime(this.prisma);
    const rows = await liveNominationsOf(this.prisma, tenantId, personId, at);
    const schools = rows.length
      ? await this.prisma.organizations.findMany({
          where: {
            tenant_id: tenantId,
            id: { in: rows.map((row) => row.organization_id) },
          },
          select: { id: true, name: true },
          take: rows.length,
        })
      : [];
    const names = new Map(schools.map((school) => [school.id, school.name]));
    return {
      items: rows.map((row) => ({
        id: row.id,
        family: row.operations[0].slice(APPROVER_OPERATION_PREFIX.length),
        organization_id: row.organization_id,
        school_name: names.get(row.organization_id) ?? null,
        effective_to: row.effective_to,
      })),
    };
  }
}
