import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R9-03-sib tenant guard for the alumni-event create / update paths.
 *
 * createEvent / updateEvent stamp/scope the row's tenant_id from the JWT but write
 * the optional CLIENT-supplied organizer_id FK into public_users. Prisma bypasses
 * RLS and the DB FK constraint only requires the referenced user to exist in SOME
 * tenant, so without this check a tenant-A admin could create/repoint an in-tenant
 * event whose organizer is tenant-B's user. Mirrors addContribution /
 * registerForEvent's findFirst-then-404 FK validation in the same service.
 *
 * public_users carries a nullable tenant_id and a deleted_at column, so the
 * organizer must live in the caller's tenant AND not be soft-deleted.
 */
type OrganizerFk =
  | Prisma.alumni_eventsUncheckedCreateInput['organizer_id']
  | Prisma.alumni_eventsUncheckedUpdateInput['organizer_id'];

/** Coerce a bare string / { set } update op / null to a plain id, or undefined. */
function organizerId(value: OrganizerFk): string | undefined {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'set' in value) {
    const { set } = value as { set?: unknown };
    if (typeof set === 'string') return set;
  }
  return undefined;
}

export async function assertAlumniEventOrganizerInTenant(
  prisma: PrismaService,
  tenantId: string,
  organizer: OrganizerFk,
): Promise<void> {
  const id = organizerId(organizer);
  if (!id) return;
  const found = await prisma.public_users.findFirst({
    where: { id, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!found) throw new NotFoundException('Organizer not found');
}

/**
 * Idempotency backstop for addContribution: alumni_contributions has no
 * @@unique, so a double-submit would double-count a donation. Returns a
 * matching row recorded within the last ~60s on the natural key, else null.
 * transaction_reference is not in CreateContributionDto so it cannot
 * disambiguate here.
 */
export function findRecentDuplicateContribution(
  prisma: PrismaService,
  data: Prisma.alumni_contributionsUncheckedCreateInput,
) {
  return prisma.alumni_contributions.findFirst({
    where: {
      tenant_id: data.tenant_id,
      alumni_id: data.alumni_id,
      contribution_type: data.contribution_type,
      amount: data.amount ?? null,
      contribution_date: data.contribution_date,
      created_at: { gte: new Date(Date.now() - 60_000) },
    },
  });
}

/**
 * Donor-name nest for alumni contributions. PII clamp: project only the donor's
 * student first/last name — never national_id / date_of_birth / guardian_*.
 */
export const ALUMNI_DONOR_INCLUDE = {
  alumni: {
    include: {
      students: { select: { first_name: true, last_name: true } },
    },
  },
} as const;
