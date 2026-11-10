import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import type { LmsAssignmentFileProfile } from './lms-assignment-file-profile';
import {
  evaluateLmsPolicyInputs,
  type LmsPolicyInput,
  type LmsResolvedPolicy,
} from './lms-assignment-policy.helper';
import type { LmsModelAssignmentRow } from './lms-assignment-model-access.helper';

/**
 * Evaluate the policy inputs against the tenant timezone, the profile and the approved
 * assessment-plan component, or refuse with 422 and the full list of failing inputs.
 */
export async function resolvePolicyOrRefuse(
  prisma: PrismaService,
  tenantId: string,
  assignment: LmsModelAssignmentRow,
  input: LmsPolicyInput,
  fileProfile: LmsAssignmentFileProfile,
): Promise<LmsResolvedPolicy> {
  const component = input.component_ref
    ? await prisma.assessment_definition_versions.findFirst({
        where: {
          id: input.component_ref,
          tenant_id: tenantId,
          ...(assignment.organization_id
            ? { organization_id: assignment.organization_id }
            : {}),
        },
        select: { unit: true, weight: true },
      })
    : null;
  const { failing, resolved } = evaluateLmsPolicyInputs(input, {
    timezone: await resolveTenantTimezone(prisma, tenantId),
    filesEnabled: fileProfile.filePurposesEnabled,
    component,
  });
  if (
    assignment.submission_format &&
    input.submission_format !== assignment.submission_format
  ) {
    failing.push({ input: 'submission_format', reason: 'differs_from_draft' });
  }
  if (!resolved || failing.length > 0) {
    throw new DomainException(
      ErrorCode.ASSIGNMENT_POLICY_INVALID,
      'Publication is blocked until the listed policy inputs are fixed.',
      { failing_inputs: failing },
    );
  }
  return resolved;
}
