import { ErrorCode } from '../../common/errors/error-codes';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  toDateOnly,
  workLeaveError,
} from '../work-leave/work-leave-access.helper';
import {
  effectivePolicy,
  policyType,
} from '../work-leave/work-leave-leave-policy.helper';
import { daysLeft } from './school-leave-balance.helper';
import type { SchoolLeaveRequestDto } from './dto/school-leave.dto';
import type { SchoolLeaveActor } from './school-leave-live.helper';
import { requestView, versionView } from './school-leave-view.helper';

const DAY_MS = 86_400_000;

/** Own balances of this year and own requests, newest first. */
export async function myLeave(
  prisma: PrismaService,
  actor: SchoolLeaveActor,
  staff: { id: string },
) {
  const today = await resolveTenantLocalDate(prisma, actor.tenantId);
  const policy = versionView(
    await effectivePolicy(prisma, actor.tenantId, actor.actingSchoolId, today),
  );
  const balances = await Promise.all(
    (policy?.kinds ?? []).map(async (kind) => ({
      leave_type_code: kind.code,
      days_per_year: kind.days_per_year,
      notice_days: kind.notice_days,
      half_days_allowed: kind.half_days_allowed,
      days_left: (
        await daysLeft(prisma, {
          tenantId: actor.tenantId,
          staffId: staff.id,
          typeCode: kind.code,
          year: today.slice(0, 4),
          daysPerYear: kind.days_per_year,
        })
      ).toFixed(2),
    })),
  );
  const rows = await prisma.leave_requests.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.actingSchoolId,
      staff_id: staff.id,
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: 100,
  });
  return {
    policy_published: policy !== null,
    balances,
    requests: rows.map(requestView),
  };
}

/** One calendar year, and the notice the policy asks for. */
export async function checkLeaveDates(
  prisma: PrismaService,
  actor: SchoolLeaveActor,
  body: SchoolLeaveRequestDto,
) {
  if (body.start_date.slice(0, 4) !== body.end_date.slice(0, 4))
    throw workLeaveError(
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
      'Ask for each calendar year separately',
    );
  const policy = await effectivePolicy(
    prisma,
    actor.tenantId,
    actor.actingSchoolId,
    body.start_date,
  );
  // No policy or kind: the writer refuses with its own reason.
  const kind = policyType(policy, body.leave_type_code);
  if (!kind) return;
  const today = await resolveTenantLocalDate(prisma, actor.tenantId);
  const ahead =
    (toDateOnly(body.start_date).getTime() - toDateOnly(today).getTime()) /
    DAY_MS;
  if (ahead < kind.notice_days)
    throw workLeaveError(
      ErrorCode.WORK_LEAVE_DECISION_INVALID,
      `This leave needs ${kind.notice_days} days notice`,
    );
}
