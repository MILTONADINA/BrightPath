import { createHash } from 'node:crypto';
import { applyDecorators, type ExecutionContext } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  AssessmentPolicyVersionDto,
  AssessmentPreviewDto,
} from './dto/academic-structure.dto';

/**
 * Per-actor rate-limit buckets of feature 02 (FR-001, spec "API Requirements" and "Cross-spec
 * API conventions"). A bucket is a named counter key on the SHARED tiers configured in
 * app.module.ts (short, medium, long; PostgresThrottlerStorage, so counters are atomic, shared
 * across instances and fail closed with 503 on a counter-store fault).
 *
 * No limit or window is declared here: each override sets only `generateKey`, so the guard
 * falls back to the limit and ttl of the shared tier of the same name. Bucket sizes are
 * calibrated by LB-34 on those tiers, never invented in this file.
 *
 * The tracker is the one AppThrottlerGuard resolves (the verified JWT subject, else the IP),
 * so the key is per actor. Publish and supersede share one bucket: an actor cannot double a
 * policy-write budget by alternating the two routes. Preview has its own bucket, so a burst of
 * compute-only previews can never exhaust the budget of an authoritative policy write.
 */
export const ACADEMIC_ASSESSMENT_THROTTLE_TIERS = [
  'short',
  'medium',
  'long',
] as const;

export const ASSESSMENT_POLICY_WRITE_BUCKET =
  'academic-assessment-policy-write';
export const ASSESSMENT_PREVIEW_BUCKET = 'academic-assessment-preview';

/** Counter key of one actor in one named bucket on one shared tier. Same hash form as the guard default. */
export function assessmentBucketKey(
  bucket: string,
  tracker: string,
  tierName: string,
): string {
  return createHash('sha256')
    .update(`${bucket}-${tierName}-${tracker}`)
    .digest('hex');
}

function bucketOptions(bucket: string) {
  const generateKey = (
    _context: ExecutionContext,
    tracker: string,
    tierName: string,
  ): string => assessmentBucketKey(bucket, tracker, tierName);
  return Object.fromEntries(
    ACADEMIC_ASSESSMENT_THROTTLE_TIERS.map((tier) => [tier, { generateKey }]),
  );
}

/** Per-actor bucket shared by policy publish and supersede. */
export const AssessmentPolicyWriteThrottle = () =>
  Throttle(bucketOptions(ASSESSMENT_POLICY_WRITE_BUCKET));

/** Separate per-actor bucket of the compute-only preview. */
export const AssessmentPreviewThrottle = () =>
  Throttle(bucketOptions(ASSESSMENT_PREVIEW_BUCKET));

/**
 * POST /academic/assessment-policies: the policy-write bucket plus the route's unchanged
 * Swagger contract. The Swagger decorators are listed bottom-up, the order the stacked
 * decorators they replace were applied in, so the generated operation is identical.
 */
export const PublishAssessmentPolicyApi = () =>
  applyDecorators(
    ApiConflictResponse({
      description: 'STALE_BASE_VERSION: a current version exists; supersede it',
    }),
    ApiCreatedResponse({ type: AssessmentPolicyVersionDto }),
    ApiUnprocessableEntityResponse({
      description:
        'WEIGHTS_OVERLAP, WEIGHTS_INCOMPLETE, ROUNDING_POLICY_UNKNOWN, DATE_INVALID',
    }),
    ApiOperation({
      summary:
        'Publish the first grading policy version of a school (BP-ASSESSMENT-POLICY-001)',
    }),
    ApiHeader({ name: 'Idempotency-Key', required: true }),
    AssessmentPolicyWriteThrottle(),
  );

/** POST /academic/assessment-policies/:id/supersede: same bucket, unchanged Swagger contract. */
export const SupersedeAssessmentPolicyApi = () =>
  applyDecorators(
    ApiConflictResponse({
      description: 'STALE_BASE_VERSION (nothing written)',
    }),
    ApiCreatedResponse({ type: AssessmentPolicyVersionDto }),
    ApiOperation({
      summary:
        'Supersede the current policy version; prior grades keep their version',
    }),
    ApiHeader({ name: 'Idempotency-Key', required: true }),
    AssessmentPolicyWriteThrottle(),
  );

/** POST /academic/assessments/:id/preview: the preview bucket, unchanged Swagger contract. */
export const PreviewAssessmentApi = () =>
  applyDecorators(
    ApiOkResponse({ type: AssessmentPreviewDto }),
    ApiOperation({
      summary:
        'Preview a contribution from exact source values; nothing is stored (preview: true)',
    }),
    AssessmentPreviewThrottle(),
  );
