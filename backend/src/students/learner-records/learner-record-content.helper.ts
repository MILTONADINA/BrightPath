import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type {
  LearnerRecordDraft,
  LearnerRecordFamily,
  LearnerRecordScope,
} from './learner-record.types';

const dbDay = (day: string) => new Date(`${day}T00:00:00.000Z`);

const CONTENT_KEY = {
  'student-achievement': 'achievement',
  'student-certificate': 'certificate',
  'sports-team-membership': 'membership',
} as const;

/** The content of a SET draft must be the one that belongs to the family. */
export function assertFamilyContent(
  family: LearnerRecordFamily,
  draft: LearnerRecordDraft,
): void {
  const present = Object.values(CONTENT_KEY).filter((key) => draft[key]);
  if (present.length === 1 && present[0] === CONTENT_KEY[family]) return;
  throw new BadRequestException(
    'The record content is missing for this family',
  );
}

/** FR-012: every referenced row must belong to the caller's tenant. */
export async function assertContentReferences(
  prisma: PrismaService,
  scope: LearnerRecordScope,
  draft: LearnerRecordDraft,
): Promise<void> {
  const { achievement, membership } = draft;
  const tenant_id = scope.tenantId;
  if (achievement?.academic_year_id) {
    const year = await prisma.academic_years.findFirst({
      where: { id: achievement.academic_year_id, tenant_id },
      select: { id: true },
    });
    if (!year) throw new NotFoundException('Academic year not found');
  }
  if (achievement?.term_id) {
    const term = await prisma.terms.findFirst({
      where: { id: achievement.term_id, tenant_id },
      select: { id: true },
    });
    if (!term) throw new NotFoundException('Term not found');
  }
  if (membership) {
    const team = await prisma.sports_teams.findFirst({
      where: { id: membership.team_id, tenant_id },
      select: { id: true },
    });
    if (!team) throw new NotFoundException('Sports team not found');
  }
}

/** Store one version's content next to its header, in the same transaction. */
export async function createContent(
  tx: Prisma.TransactionClient,
  scope: LearnerRecordScope,
  versionId: string,
  draft: LearnerRecordDraft,
): Promise<void> {
  const owner = {
    version_id: versionId,
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const { achievement, certificate, membership } = draft;
  if (achievement) {
    const { achievement_date, position, ...fields } = achievement;
    await tx.learner_achievement_details.create({
      data: {
        ...owner,
        ...fields,
        achievement_date: dbDay(achievement_date),
        finishing_position: position,
      },
    });
  }
  if (certificate) {
    const { valid_until, ...fields } = certificate;
    await tx.learner_certificate_details.create({
      data: {
        ...owner,
        ...fields,
        valid_until: valid_until ? dbDay(valid_until) : null,
      },
    });
  }
  if (membership) {
    const { joined_date, ...fields } = membership;
    await tx.learner_team_membership_details.create({
      data: {
        ...owner,
        ...fields,
        joined_date: joined_date ? dbDay(joined_date) : null,
      },
    });
  }
}

/** The content relations a version is read with. */
export const VERSION_CONTENT_INCLUDE = {
  publication: true,
  achievement: true,
  certificate: true,
  membership: true,
} satisfies Prisma.learner_record_versionsInclude;

export type LearnerRecordVersionRow = Prisma.learner_record_versionsGetPayload<{
  include: typeof VERSION_CONTENT_INCLUDE;
}>;

/** The family content of a stored version without its scope columns. */
export function versionContent(
  row: LearnerRecordVersionRow,
): Record<string, unknown> | null {
  const stored = row.achievement ?? row.certificate ?? row.membership;
  if (!stored) return null;
  const {
    version_id: _version,
    tenant_id: _tenant,
    organization_id: _school,
    ...content
  } = stored;
  // INV-VERIFY-078: the stored dates are calendar days, not instants.
  return Object.fromEntries(
    Object.entries(content).map(([key, value]) => [
      key,
      value instanceof Date ? value.toISOString().slice(0, 10) : value,
    ]),
  );
}
