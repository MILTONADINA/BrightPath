import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  GUARDIAN_PATH_PROJECTION,
  narrowGuardianRecipientPairs,
} from '../identity/learner-relationship-path-narrowing.helper';
import { identityRelationshipsEnabled } from '../identity/learner-relationship-live-set.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { RecipientItemDto, RecipientType } from './dto/communications.dto';

const key = (type: RecipientType, id: string) => `${type}:${id}`;

export type CommunicationRecipientAuthorizationClient = Pick<
  PrismaService,
  | 'profiles'
  | 'students'
  | 'staff'
  | 'guardians'
  | 'student_guardians'
  | 'learner_relationships'
  | 'organizations'
>;

/** Guardian links one recipient batch may examine for FR-012 narrowing. */
const MAX_GUARDIAN_RECIPIENT_LINKS = 1000;

/**
 * FR-012/FR-017: identity.relationships ON keeps a parent recipient only when
 * the guardian user holds a live guardian-purpose relationship for at least
 * one in-scope learner. An emergency-contact-only, payer-only or
 * sponsor-only party is not a guardian recipient. OFF: unchanged.
 */
async function liveGuardianRecipientUserIds(
  prisma: CommunicationRecipientAuthorizationClient,
  tenantId: string,
  userIds: readonly string[],
  scope: ActorOrganizationScope,
): Promise<Set<string> | null> {
  if (!identityRelationshipsEnabled()) return null;
  if (userIds.length === 0) return new Set();
  const links = await prisma.student_guardians.findMany({
    where: {
      tenant_id: tenantId,
      guardians: { tenant_id: tenantId, user_id: { in: [...userIds] } },
      students: {
        tenant_id: tenantId,
        deleted_at: null,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
      },
    },
    select: { student_id: true, guardians: { select: { user_id: true } } },
    orderBy: { student_id: 'asc' },
    take: MAX_GUARDIAN_RECIPIENT_LINKS,
  });
  const kept = await narrowGuardianRecipientPairs(
    prisma,
    tenantId,
    scope.tenantWide ? undefined : scope.organizationIds,
    // INV-TENANCY-012: links without a linked account cannot receive
    // anything; drop them instead of coercing '' through the narrowing
    // helper.
    links.flatMap((l) =>
      l.guardians?.user_id
        ? [{ userId: l.guardians.user_id, learnerId: l.student_id }]
        : [],
    ),
    GUARDIAN_PATH_PROJECTION,
  );
  return new Set(kept.map((p) => p.userId));
}

/**
 * Resolve opaque recipient IDs through their school-bearing domain records.
 * Candidate-list filtering is UX only; the mutation must repeat authority.
 */
export async function authorizedCommunicationRecipientKeys(
  prisma: CommunicationRecipientAuthorizationClient,
  tenantId: string,
  recipients: RecipientItemDto[],
  scope: ActorOrganizationScope,
): Promise<Set<string>> {
  const allIds = [...new Set(recipients.map((item) => item.recipient_id))];
  const idsFor = (type: RecipientType) =>
    recipients
      .filter((item) => item.recipient_type === type)
      .map((item) => item.recipient_id);
  const organizations = scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
  const [profiles, students, staff, guardians] = await Promise.all([
    prisma.profiles.findMany({
      where: { id: { in: allIds }, tenant_id: tenantId },
      select: { id: true },
      take: allIds.length,
    }),
    prisma.students.findMany({
      where: {
        tenant_id: tenantId,
        profile_id: { in: idsFor(RecipientType.STUDENT) },
        deleted_at: null,
        ...organizations,
      },
      select: { profile_id: true },
      take: allIds.length,
    }),
    prisma.staff.findMany({
      where: {
        tenant_id: tenantId,
        OR: [
          { profile_id: { in: idsFor(RecipientType.STAFF) } },
          { user_id: { in: idsFor(RecipientType.STAFF) } },
        ],
        deleted_at: null,
        ...organizations,
      },
      select: { profile_id: true, user_id: true },
      take: allIds.length,
    }),
    prisma.guardians.findMany({
      where: {
        tenant_id: tenantId,
        user_id: { in: idsFor(RecipientType.PARENT) },
        ...(scope.tenantWide
          ? {}
          : {
              student_guardians: {
                some: {
                  students: {
                    tenant_id: tenantId,
                    organization_id: { in: scope.organizationIds },
                    deleted_at: null,
                  },
                },
              },
            }),
      },
      select: { user_id: true },
      take: allIds.length,
    }),
  ]);
  const tenantProfiles = new Set(profiles.map((row) => row.id));
  const authorized = new Set<string>();
  for (const row of students) {
    if (row.profile_id && tenantProfiles.has(row.profile_id)) {
      authorized.add(key(RecipientType.STUDENT, row.profile_id));
    }
  }
  for (const row of staff) {
    for (const id of [row.profile_id, row.user_id]) {
      if (id && tenantProfiles.has(id)) {
        authorized.add(key(RecipientType.STAFF, id));
      }
    }
  }
  const liveGuardians = await liveGuardianRecipientUserIds(
    prisma,
    tenantId,
    guardians.flatMap((row) => (row.user_id ? [row.user_id] : [])),
    scope,
  );
  for (const row of guardians) {
    if (liveGuardians && !(row.user_id && liveGuardians.has(row.user_id))) {
      continue;
    }
    if (row.user_id && tenantProfiles.has(row.user_id)) {
      authorized.add(key(RecipientType.PARENT, row.user_id));
    }
  }
  return authorized;
}

export function isAuthorizedCommunicationRecipient(
  authorized: ReadonlySet<string>,
  recipient: RecipientItemDto,
): boolean {
  return authorized.has(key(recipient.recipient_type, recipient.recipient_id));
}

/** Resolve a deliverable address only after the domain relationship is proven. */
export async function authorizedCommunicationRecipientEmail(
  prisma: CommunicationRecipientAuthorizationClient,
  tenantId: string,
  recipient: RecipientItemDto,
  scope: ActorOrganizationScope,
): Promise<{ authorized: boolean; email: string | null }> {
  const authorized = await authorizedCommunicationRecipientKeys(
    prisma,
    tenantId,
    [recipient],
    scope,
  );
  if (!isAuthorizedCommunicationRecipient(authorized, recipient)) {
    return { authorized: false, email: null };
  }
  const profile = await prisma.profiles.findFirst({
    where: { id: recipient.recipient_id, tenant_id: tenantId },
    select: { email: true },
  });
  return { authorized: true, email: profile?.email ?? null };
}
