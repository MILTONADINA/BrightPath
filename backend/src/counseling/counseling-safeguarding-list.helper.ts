import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import { requireCaseAccess } from './counseling-case-access.helper';
import { toHoldDto } from './counseling-safeguarding.helper';
import { HoldPageDto, HoldPageQueryDto } from './dto/safeguarding.dto';

/** The collaborators a hold listing needs. */
export interface HoldListDeps {
  prisma: PrismaService;
  audit: AuditService;
  capability: CounselingCapabilityService;
}

/**
 * Lists the safeguarding holds of one case (FR-005). Referrers and administrators
 * without the read capability and an assignment receive the case 404 before any
 * hold row is read. Keyset-paginated, capped at 100 by the query DTO.
 */
export async function listHoldPage(
  deps: HoldListDeps,
  actor: CounselingActor,
  caseId: string,
  query: HoldPageQueryDto,
): Promise<HoldPageDto> {
  const found = await requireCaseAccess(
    deps.prisma,
    { capability: deps.capability, audit: deps.audit },
    {
      tenantId: actor.tenantId,
      actorId: actor.actorId,
      caseId,
      capability: COUNSELING_CAPABILITY.SAFEGUARDING_READ,
      operation: 'counseling.safeguarding.list',
    },
  );
  const rows = await deps.prisma.counseling_safeguarding_holds.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: found.organization_id,
      case_id: found.id,
    },
    orderBy: [{ placed_at: 'desc' }, { id: 'desc' }],
    take: query.limit + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  });
  await deps.audit.logAwait({
    tenantId: actor.tenantId,
    userId: actor.actorId,
    action: 'READ',
    resourceType: 'CounselingSafeguardingHold',
    changes: { scope: 'hold.list' },
  });
  const page = rows.slice(0, query.limit);
  return {
    items: page.map(toHoldDto),
    next_cursor: rows.length > query.limit ? page[page.length - 1].id : null,
  };
}
