import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { RecipientItemDto, RecipientType } from './dto/communications.dto';

const key = (type: RecipientType, id: string) => `${type}:${id}`;

export type CommunicationRecipientAuthorizationClient = Pick<
  PrismaService,
  'profiles' | 'students' | 'staff' | 'guardians'
>;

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
  for (const row of guardians) {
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
