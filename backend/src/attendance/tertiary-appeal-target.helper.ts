import type { PrismaService } from '../prisma/prisma.service';
import type { TertiaryAppealTarget } from './dto/tertiary-exceptions-appeals.dto';
import {
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';

/** What an appeal needs from its target: learner, original decider, current version. */
export interface AppealTargetFacts {
  learnerId: string;
  decidedBy: string;
  version: number;
}

type TargetReader = Pick<
  PrismaService,
  | 'attendance_eligibility_decisions'
  | 'attendance_excuses'
  | 'attendance_excuse_decisions'
  | 'academic_exceptions'
  | 'attendance_notices'
>;

/**
 * Resolve an appeal target inside the actor's tenant AND school leaf; any
 * other leaf, an undecided target or an unknown id is 404 (opacity).
 */
export async function resolveAppealTarget(
  prisma: TargetReader,
  actor: TertiaryActor,
  kind: TertiaryAppealTarget,
  targetId: string,
): Promise<AppealTargetFacts> {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  let facts: AppealTargetFacts | null = null;
  if (kind === 'ELIGIBILITY_DECISION') {
    const row = await prisma.attendance_eligibility_decisions.findFirst({
      where: { ...scope, id: targetId },
      select: { learner_id: true, decided_by: true, version_no: true },
    });
    facts = row && {
      learnerId: row.learner_id,
      decidedBy: row.decided_by,
      version: row.version_no,
    };
  } else if (kind === 'EXCUSE_DECISION') {
    const excuse = await prisma.attendance_excuses.findFirst({
      where: { ...scope, id: targetId },
      select: { learner_id: true },
    });
    const decision = excuse
      ? await prisma.attendance_excuse_decisions.findFirst({
          where: { ...scope, excuse_id: targetId },
          orderBy: { version_no: 'desc' },
          select: { decided_by: true, version_no: true },
        })
      : null;
    facts =
      excuse && decision
        ? {
            learnerId: excuse.learner_id,
            decidedBy: decision.decided_by,
            version: decision.version_no,
          }
        : null;
  } else if (kind === 'EXCEPTION_DECISION') {
    const row = await prisma.academic_exceptions.findFirst({
      where: { ...scope, id: targetId, approved_by: { not: null } },
      select: { learner_id: true, approved_by: true },
    });
    facts = row?.approved_by
      ? { learnerId: row.learner_id, decidedBy: row.approved_by, version: 1 }
      : null;
  } else {
    const row = await prisma.attendance_notices.findFirst({
      where: { ...scope, id: targetId },
      select: { learner_id: true, issued_by: true },
    });
    facts = row && {
      learnerId: row.learner_id,
      decidedBy: row.issued_by,
      version: 1,
    };
  }
  if (!facts) throw tertiaryNotFound();
  return facts;
}
