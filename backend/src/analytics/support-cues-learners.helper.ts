import { ForbiddenException, Logger } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { CapabilityScopedRequest } from './analytics-capability.guard';
import { capabilityAccessContext } from './analytics-capability-context.helper';
import type { SupportCueQueueQueryDto } from './dto/support-cue.dto';
import { supportCueAudience } from './support-cue-audience.helper';
import { toCueRow } from './support-cues-prisma.store';

const OPEN_STATES = ['SUGGESTED', 'UNDER_REVIEW'];
/** More than this is refused, never cut short. */
const BOUND = 2000;

/**
 * FR-005 and FR-007: the open cues grouped by learner, one keyset page of
 * learners ordered by id (never by how many cues they have). Every read
 * carries the tenant and the school, and only the caller's learners
 * (supportCueAudience) are reachable.
 */
export async function readSupportCueLearners(
  prisma: PrismaService,
  query: SupportCueQueueQueryDto,
  req: CapabilityScopedRequest,
) {
  const context = capabilityAccessContext(req);
  assertScopeCoversOrganization(
    context.organizationScope,
    query.organization_id,
    'that school',
  );
  const school = {
    tenant_id: context.tenantId,
    organization_id: query.organization_id,
  };
  const audience = await supportCueAudience(
    prisma,
    school.tenant_id,
    school.organization_id,
    req.user.sub,
  );
  if (audience === undefined) {
    throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
  }
  const open = { ...school, state: { in: OPEN_STATES } };
  const flagged = await prisma.support_cues.findMany({
    where: { ...open, ...(audience ? { student_id: { in: audience } } : {}) },
    select: { student_id: true },
    distinct: ['student_id'],
    take: BOUND + 1,
  });
  if (flagged.length > BOUND) refuseOverBound();
  const limit = query.limit ?? 50;
  const learners = await prisma.students.findMany({
    where: {
      ...school,
      deleted_at: null,
      id: {
        in: [...new Set(flagged.map((row) => row.student_id))],
        ...(query.cursor ? { gt: query.cursor } : {}),
      },
    },
    select: {
      id: true,
      first_name: true,
      last_name: true,
      admission_number: true,
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = learners.slice(0, limit);
  const cues = await prisma.support_cues.findMany({
    where: { ...open, student_id: { in: page.map((row) => row.id) } },
    orderBy: { id: 'asc' },
    take: BOUND + 1,
  });
  if (cues.length > BOUND) refuseOverBound();
  return {
    rows: page.map((learner) => ({
      studentId: learner.id,
      firstName: learner.first_name,
      lastName: learner.last_name,
      admissionNumber: learner.admission_number,
      cues: cues
        .filter((row) => row.student_id === learner.id)
        .map(toCueRow)
        .map((row) => ({
          cueId: row.id,
          state: row.state,
          reasonCodes: row.reasonCodes,
          sources: row.sources,
          missingSources: row.missingSources,
          limits: row.limits,
        })),
    })),
    nextCursor: learners.length > limit ? page[page.length - 1].id : null,
    pagination: 'LIVE_KEYSET' as const,
  };
}

/** Closed words only: no person, tenant or school. */
function refuseOverBound(): never {
  new Logger('SupportCueLearners').warn(
    'support_cue_learners_over_bound_total',
  );
  throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
}
