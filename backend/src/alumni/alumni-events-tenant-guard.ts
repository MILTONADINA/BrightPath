import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ALUMNI_EVENT_REGISTRATION_LIVE_SELECT } from './alumni-registration.helper';
import {
  ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';
import {
  alumniStudentScopeWhere,
  requireAlumniScope,
} from './alumni-organization-scope.helper';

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
  rawScope: ActorOrganizationScope | undefined,
): Promise<void> {
  const scope = requireAlumniScope(rawScope);
  const id = organizerId(organizer);
  if (!id) {
    if (!scope.tenantWide) {
      throw new ForbiddenException(
        'A school-scoped alumni event requires an organizer in that school',
      );
    }
    return;
  }
  const found = scope.tenantWide
    ? await prisma.public_users.findFirst({
        where: { id, tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      })
    : await prisma.public_users.findFirst({
        where: { id, tenant_id: tenantId, deleted_at: null },
        select: { id: true, staff: { select: { organization_id: true } } },
      });
  if (!found) throw new NotFoundException('Organizer not found');
  if (!scope.tenantWide) {
    const staff =
      'staff' in found
        ? (found as { staff: { organization_id: string } | null }).staff
        : null;
    assertScopeCoversOrganization(
      scope,
      staff?.organization_id,
      'that organizer school',
    );
  }
}

/** Double-submit window for the contribution idempotency backstop. */
const CONTRIBUTION_DUPLICATE_WINDOW_MS = 60_000;

/**
 * Every column POST /alumni/:alumniId/contributions can set: CreateContributionDto
 * plus the two server-stamped scope columns. Anything else on the row takes a DB
 * default that is therefore identical across two rows written by this route.
 */
const CONTRIBUTION_INPUT_COLUMNS: ReadonlySet<string> = new Set([
  'tenant_id',
  'alumni_id',
  'contribution_type',
  'description',
  'contribution_date',
  'currency',
  'purpose',
  'payment_method',
  // FR-012: always `false` (withoutImplicitRecognition), so it never splits
  // a retry from its original; listed so the dedup still runs.
  'public_acknowledgment',
]);

/**
 * The calendar day the `contribution_date` DEFAULT (CURRENT_DATE) will stamp.
 * Read from the DB inside the SAME transaction that does the insert, so it is
 * the value the row will actually get (CURRENT_DATE is fixed for a transaction)
 * and never a calendar day invented from a JS instant. Returns undefined when
 * the DB cannot answer, which makes the caller fail closed (record the money).
 */
async function defaultContributionDate(
  tx: Prisma.TransactionClient,
): Promise<Date | undefined> {
  const [row] = await tx.$queryRaw<Array<{ today: string }>>(
    Prisma.sql`SELECT CURRENT_DATE::text AS today`,
  );
  const day = String(row?.today ?? '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day)
    ? new Date(`${day}T00:00:00.000Z`)
    : undefined;
}

/**
 * Idempotency backstop for addContribution: alumni_contributions has no
 * @@unique, so a double-submit would double-count a donation.
 *
 * The key must cover EVERY client-supplied column. The previous key matched on
 * (tenant, alumni, type, amount, contribution_date) only, so two genuinely
 * DIFFERENT gifts recorded in the same minute collapsed into one — 100 KES then
 * 100 USD, two differently-purposed gifts, two in-kind gifts whose amount is
 * null — and the caller got the FIRST row back as if its own donation had been
 * created. That is a lost financial record, so only a byte-identical resubmit
 * may be treated as a duplicate.
 *
 * FR-002 (feature 44): the `amount` column is retired, so it is no longer part
 * of the key; POST /alumni/:alumniId/contributions refuses with 422 anyway.
 *
 * Returns null (= "cannot prove these are the same donation, so record it")
 * when the payload carries a column outside the covered set or when the
 * defaulted contribution_date cannot be resolved.
 */
async function recentDuplicateWhere(
  tx: Prisma.TransactionClient,
  data: Prisma.alumni_contributionsUncheckedCreateInput,
): Promise<Prisma.alumni_contributionsWhereInput | null> {
  for (const [column, value] of Object.entries(data)) {
    if (value !== undefined && !CONTRIBUTION_INPUT_COLUMNS.has(column)) {
      return null;
    }
  }
  const contributionDate =
    data.contribution_date ?? (await defaultContributionDate(tx));
  if (contributionDate === undefined) return null;

  return {
    tenant_id: data.tenant_id,
    alumni_id: data.alumni_id,
    contribution_type: data.contribution_type,
    // Required by the create input; a dropped filter here would over-match.
    description: data.description,
    contribution_date: contributionDate,
    currency: data.currency ?? null,
    purpose: data.purpose ?? null,
    payment_method: data.payment_method ?? null,
    created_at: {
      gte: new Date(Date.now() - CONTRIBUTION_DUPLICATE_WINDOW_MS),
    },
  };
}

/**
 * Record a donation, with the duplicate check and the insert as ONE atomic step.
 *
 * Unlocked read-then-write let two retries of the same submit both find no
 * duplicate and both insert, double-counting the donation. There is no @@unique
 * on alumni_contributions to fall back on (and migrations lag production, so a
 * constraint could not be assumed live even if declared), therefore the parent
 * alumnus row is held FOR UPDATE across both statements: a second request for
 * the same donor waits until the first has committed and then sees its row.
 * The lock also re-checks tenant ownership under the lock.
 */
export async function addContributionIdempotently(
  prisma: PrismaService,
  data: Prisma.alumni_contributionsUncheckedCreateInput,
) {
  // 404 a foreign alumni_id before writing the contribution (cross-tenant FK).
  const alumni = await prisma.alumni.findFirst({
    where: { id: data.alumni_id, tenant_id: data.tenant_id },
    select: { id: true },
  });
  if (!alumni) throw new NotFoundException('Alumni not found');

  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM public.alumni
      WHERE id = ${data.alumni_id}::uuid
        AND tenant_id = ${data.tenant_id}::uuid
      FOR UPDATE
    `);
    if (locked.length === 0) throw new NotFoundException('Alumni not found');

    const where = await recentDuplicateWhere(tx, data);
    const duplicate = where
      ? await tx.alumni_contributions.findFirst({ where })
      : null;
    if (duplicate) return duplicate;
    return tx.alumni_contributions.create({ data });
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

/**
 * R107: registrant nest for the TEACHER-reachable event-detail embed. PII clamp:
 * identity-only (name/grad year) — NEVER current_email / current_phone /
 * current_city / current_country / linkedin_url. Mirrors ALUMNI_DONOR_INCLUDE so
 * the two embeds stay in lockstep.
 */
export const ALUMNI_REGISTRANT_INCLUDE = {
  alumni: {
    select: {
      id: true,
      full_name: true,
      graduation_year: true,
      students: { select: { first_name: true, last_name: true } },
    },
  },
} as const;

/**
 * Event-detail embed (findEventById): registrants clamped to identity-only AND
 * bounded. R73: alumni_event_registrations is an unbounded growth relation (one
 * row per registered alumnus); a popular reunion accumulates thousands of RSVPs,
 * so an unbounded include ballooned the payload/memory and risked a timeout.
 * Cap the embed (deterministic id order); a fuller list needs its own paginated
 * endpoint.
 */
export const EVENT_DETAIL_INCLUDE = {
  alumni_event_registrations: {
    select: {
      ...ALUMNI_EVENT_REGISTRATION_LIVE_SELECT,
      ...ALUMNI_REGISTRANT_INCLUDE,
    },
    orderBy: { id: 'asc' as const },
    take: 500,
  },
} as const;

export function eventDetailIncludeForScope(
  scope: ActorOrganizationScope | undefined,
) {
  const authorized = requireAlumniScope(scope);
  return {
    alumni_event_registrations: {
      ...EVENT_DETAIL_INCLUDE.alumni_event_registrations,
      ...(authorized.tenantWide
        ? {}
        : {
            where: {
              alumni: { is: alumniStudentScopeWhere(authorized) },
            },
          }),
    },
  } as const;
}
