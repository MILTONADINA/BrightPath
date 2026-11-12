import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  NO_STAFF_ORGANIZATION_SCOPE,
  staffOrganizationScopeWhere,
  staffTenantRelationWhere,
} from './staff-organization-scope.helper';

/**
 * Feature 17 FR-017 / FR-014 / FR-009 / US-17.3: the minimized staff
 * directory projection every live `/staff` read returns.
 *
 * Only identifiers, the school assignment and the section 5 staff-account
 * fields (name, work email) leave the database. Personal phone, date of
 * birth, gender, national ID, address, emergency contacts, employment terms,
 * exit details, TSC number, bank, tax/statutory and salary columns are never
 * SELECTED, so a value already stored in them cannot reach a response, export
 * or search result. Purpose-partitioned staff data is read only through the
 * hr/* partition endpoints, each under its own capability; no projection here
 * forms a "complete staff profile".
 *
 * Every query below carries the explicit tenant predicate plus the actor's
 * organization (school) scope; Prisma runs as service_role and bypasses RLS.
 */

/** Section-5-safe identity columns from public_users (no phone, no secrets). */
export const STAFF_DIRECTORY_USER_SELECT = {
  id: true,
  tenant_id: true,
  email: true,
  first_name: true,
  last_name: true,
  preferred_name: true,
  avatar_url: true,
  status: true,
} satisfies Prisma.public_usersSelect;

/** Section-5-safe identity columns from profiles (no phone, no gender). */
export const STAFF_DIRECTORY_PROFILE_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  full_name: true,
  email: true,
  avatar_url: true,
  status: true,
} satisfies Prisma.profilesSelect;

/** Staff scalars admitted to any directory response (identifiers only). */
export const STAFF_DIRECTORY_SCALAR_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  user_id: true,
  profile_id: true,
  staff_number: true,
  created_at: true,
  updated_at: true,
} satisfies Prisma.staffSelect;

export const STAFF_DIRECTORY_SELECT = {
  ...STAFF_DIRECTORY_SCALAR_SELECT,
  users: { select: STAFF_DIRECTORY_USER_SELECT },
  profiles: { select: STAFF_DIRECTORY_PROFILE_SELECT },
} satisfies Prisma.staffSelect;

/** Columns a directory response may never carry (proof list for specs). */
export const STAFF_DIRECTORY_FORBIDDEN_COLUMNS = Object.freeze([
  'phone',
  'phone_secondary',
  'date_of_birth',
  'gender',
  'national_id',
  'address',
  'emergency_contact_name',
  'emergency_contact_phone',
  'emergency_contact_relationship',
  'employee_type',
  'designation',
  'department',
  'hire_date',
  'probation_end_date',
  'employment_status',
  'contract_end_date',
  'resignation_date',
  'termination_date',
  'termination_reason',
  'qualifications',
  'tsc_number',
  'bank_name',
  'bank_account_number',
  'bank_branch',
  'tax_pin',
  'nssf_number',
  'nhif_number',
  'salary',
] as const);

export const STAFF_DIRECTORY_MAX_PAGE_SIZE = 100;

export interface StaffDirectoryQuery {
  tenantId: string;
  organizationId?: string;
  employmentType?: string;
  employmentStatus?: string;
  department?: string;
  isTeachingStaff?: boolean;
  search?: string;
  page?: number;
  limit?: number;
  organizationScope?: ActorOrganizationScope;
}

function boundedInt(value: unknown, fallback: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : NaN;
  if (!Number.isInteger(n) || n < 1) return fallback;
  return Math.min(n, max);
}

export function staffDirectoryWhere(
  params: StaffDirectoryQuery,
): Prisma.staffWhereInput {
  const { tenantId } = params;
  const where: Prisma.staffWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    ...staffTenantRelationWhere(
      tenantId,
      staffOrganizationScopeWhere(
        params.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
        params.organizationId,
      ),
    ),
  };
  if (params.employmentType) where.employee_type = params.employmentType;
  if (params.employmentStatus) where.employment_status = params.employmentStatus;
  if (params.department) where.department = params.department;
  if (params.isTeachingStaff !== undefined) {
    where.users = {
      is: {
        tenant_id: tenantId,
        subject_assignments: params.isTeachingStaff
          ? { some: { tenant_id: tenantId } }
          : { none: { tenant_id: tenantId } },
      },
    };
  }
  if (params.search) {
    // Search matches only projected, section-5-safe fields, so a hit can
    // never disclose a value the response itself would not show.
    where.OR = [
      { staff_number: { contains: params.search, mode: 'insensitive' } },
      {
        profiles: {
          full_name: { contains: params.search, mode: 'insensitive' },
        },
      },
      {
        profiles: { email: { contains: params.search, mode: 'insensitive' } },
      },
    ];
  }
  return where;
}

/** GET /staff: minimized, capped at 100, with declared completeness. */
export async function findStaffDirectoryPage(
  prisma: PrismaService,
  params: StaffDirectoryQuery,
) {
  const page = boundedInt(params.page, 1, Number.MAX_SAFE_INTEGER);
  const limit = boundedInt(params.limit, 50, STAFF_DIRECTORY_MAX_PAGE_SIZE);
  const where = staffDirectoryWhere(params);
  const skip = (page - 1) * limit;
  const [data, total] = await Promise.all([
    prisma.staff.findMany({
      where,
      take: limit,
      skip,
      select: STAFF_DIRECTORY_SELECT,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    }),
    prisma.staff.count({ where }),
  ]);
  return {
    data,
    meta: {
      total,
      page,
      limit,
      hasMore: skip + data.length < total,
      complete: skip + data.length >= total,
    },
  };
}

export type StaffDirectoryRecordArgs = [
  id: string,
  tenantId: string,
  organizationScope?: ActorOrganizationScope,
];

/** GET /staff/:id: one tenant-and-organization-scoped minimized record. */
export function findStaffDirectoryRecord(
  prisma: PrismaService,
  ...[id, tenantId, organizationScope]: StaffDirectoryRecordArgs
) {
  const scope = organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE;
  return prisma.staff.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      ...staffTenantRelationWhere(
        tenantId,
        staffOrganizationScopeWhere(scope),
      ),
    },
    select: STAFF_DIRECTORY_SELECT,
  });
}
