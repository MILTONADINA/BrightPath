import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const CLAIM_KEY_PREFIX = 'notifications:grade-release';
const CLAIM_METHOD = 'INTERNAL';
const CLAIM_PATH = '/internal/notifications/grade-release';

/**
 * Atomically reserve recipients before any grade-release push leaves the
 * process. `idempotency_keys` is already in the applied production schema, and
 * its global primary key is the cross-instance arbiter: two requests may both
 * discover the same audience, but only one can claim each recipient.
 *
 * The dedicated grade_release_notification_claims migration is not applied
 * yet. Depending on it here would make every release fail in production. These
 * namespaced, non-expiring internal rows preserve the same fail-closed contract
 * until that owner-operated migration and a deliberate storage cutover occur.
 */
export async function claimGradeReleaseRecipients(
  prisma: PrismaService,
  tenantId: string,
  assessmentId: string,
  recipientIds: readonly string[],
): Promise<string[]> {
  if (recipientIds.length === 0) return [];
  const claimed = await prisma.$queryRaw<Array<{ recipient_id: string }>>(
    Prisma.sql`
      WITH candidates AS (
        SELECT DISTINCT candidate.recipient_id::uuid AS recipient_id
        FROM jsonb_array_elements_text(
          ${JSON.stringify(recipientIds)}::jsonb
        ) AS candidate(recipient_id)
      ), inserted AS (
        INSERT INTO public.idempotency_keys
          (key, method, path, response, status_code, tenant_id, expires_at)
        SELECT
          concat(
            ${CLAIM_KEY_PREFIX}, ':', ${tenantId}::text, ':',
            ${assessmentId}::text, ':', candidates.recipient_id::text
          ),
          ${CLAIM_METHOD},
          ${CLAIM_PATH},
          jsonb_build_object(
            '__gradeReleaseClaim', true,
            'assessmentId', ${assessmentId}::text,
            'recipientId', candidates.recipient_id::text
          ),
          NULL,
          ${tenantId}::uuid,
          'infinity'::timestamptz
        FROM candidates
        ON CONFLICT (key) DO NOTHING
        RETURNING response ->> 'recipientId' AS recipient_id
      )
      SELECT recipient_id FROM inserted
    `,
  );
  return claimed.map((row) => row.recipient_id);
}

/** Release only claims whose delivery conclusively produced no effect. */
export async function releaseGradeReleaseClaims(
  prisma: PrismaService,
  tenantId: string,
  assessmentId: string,
  recipientIds: readonly string[],
): Promise<void> {
  if (recipientIds.length === 0) return;
  await prisma.$executeRaw(
    Prisma.sql`
      DELETE FROM public.idempotency_keys AS claim
      USING (
        SELECT DISTINCT retryable.recipient_id::uuid AS recipient_id
        FROM jsonb_array_elements_text(
          ${JSON.stringify(recipientIds)}::jsonb
        ) AS retryable(recipient_id)
      ) AS retryable
      WHERE claim.key = concat(
          ${CLAIM_KEY_PREFIX}, ':', ${tenantId}::text, ':',
          ${assessmentId}::text, ':', retryable.recipient_id::text
        )
        AND claim.tenant_id = ${tenantId}::uuid
        AND claim.method = ${CLAIM_METHOD}
        AND claim.path = ${CLAIM_PATH}
        AND claim.response @> jsonb_build_object(
          '__gradeReleaseClaim', true,
          'assessmentId', ${assessmentId}::text,
          'recipientId', retryable.recipient_id::text
        )
    `,
  );
}
