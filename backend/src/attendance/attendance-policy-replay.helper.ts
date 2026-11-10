import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalJson } from './attendance-intent.helper';
import {
  AttendancePolicyView,
  POLICY_SELECT,
  policyConfigurationPlain,
  policyPublishRefusal,
  toPolicyView,
} from './attendance-policy.helper';
import { findPolicyVersion } from './attendance-policy-read.helper';
import {
  CreatePolicyDraftDto,
  PublishPolicyDto,
} from './dto/attendance-policy.dto';

/** The draft this intent created: the same configuration returns it; another is a conflict. */
export async function policyDraftByIntent(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  dto: CreatePolicyDraftDto,
): Promise<AttendancePolicyView | null> {
  const row = await prisma.attendance_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      draft_intent_id: dto.intent_id,
    },
    select: POLICY_SELECT,
  });
  if (!row) return null;
  const wanted = canonicalJson(policyConfigurationPlain(dto.configuration));
  if (canonicalJson(row.configuration) !== wanted) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_INTENT_CONFLICT,
      'This intent was already used for a different policy draft',
    );
  }
  return toPolicyView(row);
}

/** Map a refusal from the publish function; a same-intent retry returns the version. */
export async function publishReplayOrRefuse(
  prisma: PrismaService,
  error: unknown,
  tenantId: string,
  organizationId: string,
  versionId: string,
  dto: PublishPolicyDto,
): Promise<AttendancePolicyView> {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('uq_attendance_policy_publish_intent')) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_INTENT_CONFLICT,
      'This intent was already used to publish a different policy version',
    );
  }
  const refusal = policyPublishRefusal(error);
  if (!refusal) throw error;
  // A concurrent retry of this same publish intent won the race: return its result.
  const row = await findPolicyVersion(
    prisma,
    tenantId,
    organizationId,
    versionId,
  );
  if (row && row.publish_intent_id === dto.intent_id) return toPolicyView(row);
  throw refusal;
}
