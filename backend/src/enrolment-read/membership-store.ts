import type { Prisma } from '@prisma/client';

/** The delegates a membership read needs. PrismaService and a transaction carry all. */
export type MembershipStore = Pick<
  Prisma.TransactionClient,
  | 'enrolment_memberships'
  | 'enrolment_membership_ends'
  | 'cohort_section_link_versions'
  | 'academic_calendar_versions'
  | 'class_sections'
  | 'classes'
  | 'students'
  | 'terms'
  | 'academic_years'
>;

/**
 * What a reader that predates the membership store may be handed. A client
 * without the membership delegate has no memberships to read; a real Prisma
 * client always has it.
 */
export type MembershipReader = Partial<MembershipStore>;

export function hasMembershipStore(
  db: MembershipReader,
): db is MembershipStore {
  return db.enrolment_memberships !== undefined;
}

export interface SchoolScope {
  tenantId: string;
  organizationId: string;
}
