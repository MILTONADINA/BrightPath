import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { APP_ROLES } from '../auth/app-roles';
import { SCHOOL_WIDE_STUDENT_READ_ROLES } from '../auth/role-sets';
import {
  AdmissionPolicyAuthorship,
  AdmissionPublication,
  policyContent,
  PublicationActor,
} from './admissions-policy-publication-input.helper';

/** Who may author policy values: the known staff roles, by name, never by rank.
 * A learner, a guardian and an unknown role are in neither list.
 */
const AUTHOR_ROLES: string[] = [
  ...SCHOOL_WIDE_STUDENT_READ_ROLES,
  APP_ROLES.TEACHER,
  APP_ROLES.CLASS_TEACHER,
];

export async function staffMember(
  tx: Pick<Prisma.TransactionClient, 'user_roles'>,
  tenantId: string,
  organizationId: string,
  personId: string,
): Promise<boolean> {
  return (
    (await tx.user_roles.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        user_id: personId,
        role: { in: AUTHOR_ROLES },
      },
      select: { id: true },
    })) !== null
  );
}

/**
 * The server's own record of who authored the values being published (feature
 * 04 FR-023, feature 30 FR-028). Returns the publisher when they are among the
 * authors, otherwise one other author, otherwise nobody: the three answers the
 * own-work rule needs, without loading every record.
 */
export async function recordedAuthors(
  tx: Pick<Prisma.TransactionClient, 'admission_publication_authorships'>,
  actor: PublicationActor,
  dto: AdmissionPublication,
): Promise<string[]> {
  const where = {
    tenant_id: actor.tenantId,
    organization_id: dto.organization_id,
    kind: dto.kind,
    content: { equals: policyContent(dto) },
  };
  const select = { authored_by: true } as const;
  const own = await tx.admission_publication_authorships.findFirst({
    where: { ...where, authored_by: actor.userId },
    select,
  });
  const row =
    own ??
    (await tx.admission_publication_authorships.findFirst({ where, select }));
  return row ? [row.authored_by] : [];
}

/** A retried intent returns its first record; anything else is a reused key. */
export function replayAuthorship<
  T extends { kind: string; authored_by: string; content: Prisma.JsonValue },
>(row: T, authorId: string, dto: AdmissionPolicyAuthorship): T {
  const expected = Object.entries(policyContent(dto));
  const stored = row.content;
  const same =
    row.kind === dto.kind &&
    row.authored_by === authorId &&
    typeof stored === 'object' &&
    stored !== null &&
    !Array.isArray(stored) &&
    Object.keys(stored).length === expected.length &&
    // JSONB reorders object keys; array order stays exact.
    expected.every(
      ([key, value]) => JSON.stringify(stored[key]) === JSON.stringify(value),
    );
  if (!same)
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'Authorship intent already has different content.',
    );
  return row;
}
