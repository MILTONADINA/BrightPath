import { Inject, Injectable, OnModuleInit, Optional } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 17 FR-017 (BP-EMPLOYMENT-DATA-PURPOSE-001, BP-GLOBAL-AC-007):
 * V1 data-minimisation containment of the live `/staff` module.
 *
 * FIRST_SCHOOL_PORTAL_V1 section 5 ("Data classes") admits, for the staff
 * account class, only: name, work email, role grants and school assignment.
 * The admitted DTO-property allowlist is derived from the ACTIVE release
 * profile's data-class table, never from a code default:
 *
 * - signed profile carrying a `staff_account` data-class row: the allowlist is
 *   exactly that row's admitted semantic fields, mapped to DTO properties;
 * - unsigned profile, missing row, unreadable/throwing source, or malformed
 *   row: FAIL CLOSED. Only the four section-5 core fields stay admissible and
 *   every non-core field is outside the allowlist.
 *
 * A DTO property that no semantic field maps to is never admissible, so a new
 * DTO property is rejected until the vocabulary and a signed profile admit it.
 */

/** Section 5 class id for the staff account row. */
export const STAFF_ACCOUNT_DATA_CLASS = 'staff_account' as const;

/** The section 5 staff-account fields (the fail-closed floor). */
export const STAFF_ACCOUNT_CORE_FIELDS = Object.freeze([
  'name',
  'work_email',
  'role_grants',
  'school_assignment',
] as const);

export type StaffDtoKind = 'create' | 'update';

interface FieldProperties {
  readonly create: readonly string[];
  readonly update: readonly string[];
}

/**
 * Semantic data-class field id -> DTO properties that carry it. The vocabulary
 * lets a future signed profile admit a field; it admits nothing by itself.
 */
export const STAFF_FIELD_PROPERTIES: Readonly<Record<string, FieldProperties>> =
  Object.freeze({
    name: { create: ['fullName'], update: [] },
    work_email: { create: ['email'], update: [] },
    role_grants: { create: ['role'], update: [] },
    school_assignment: { create: ['organizationId'], update: [] },
    personal_phone: { create: ['phone'], update: ['phone', 'phone_secondary'] },
    date_of_birth: { create: ['dateOfBirth'], update: ['date_of_birth'] },
    gender: { create: ['gender'], update: ['gender'] },
    national_id: { create: [], update: ['national_id'] },
    home_address: { create: [], update: ['address'] },
    emergency_contact: {
      create: [],
      update: [
        'emergency_contact_name',
        'emergency_contact_phone',
        'emergency_contact_relationship',
      ],
    },
    staff_number: { create: ['staffNumber'], update: [] },
    department: {
      create: ['departmentId', 'department'],
      update: ['department'],
    },
    designation: { create: ['designation'], update: ['designation'] },
    employment_type: { create: ['employeeType'], update: ['employee_type'] },
    employment_terms: {
      create: ['hireDate'],
      update: [
        'hire_date',
        'probation_end_date',
        'contract_end_date',
        'employment_status',
      ],
    },
    employment_exit: {
      create: [],
      update: ['resignation_date', 'termination_date', 'termination_reason'],
    },
    professional_registration: { create: [], update: ['tsc_number'] },
    bank_details: {
      create: [],
      update: ['bank_name', 'bank_account_number', 'bank_branch'],
    },
    tax_and_statutory: {
      create: [],
      update: ['tax_pin', 'nssf_number', 'nhif_number'],
    },
    compensation: { create: [], update: ['salary'] },
  });

/**
 * Minimal structural view of the active release profile this helper reads.
 * The shared ActiveReleaseProfile (feature 61) is not on this branch, so the
 * staff module declares only what it needs and its own injection token. No
 * provider is registered for the token, so the DTO validator stays at the
 * fail-closed core floor until a signed profile reader is bound (open
 * question in s17.md).
 */
export interface ActiveReleaseProfile {
  readonly signed: boolean;
}

export const STAFF_DATA_CLASS_PROFILE = Symbol('STAFF_DATA_CLASS_PROFILE');

/** Data-class row shape a signed profile carries (section 5 machine form). */
export interface ReleaseProfileDataClassRow {
  readonly data_class: string;
  readonly admitted_fields: readonly string[];
}

type ProfileWithDataClasses = ActiveReleaseProfile & {
  readonly dataClasses?: readonly ReleaseProfileDataClassRow[];
};

/** Array.isArray without widening a readonly element type to any. */
const isList = (value: unknown): value is readonly unknown[] =>
  Array.isArray(value);

/** Admitted semantic fields; fail closed to the core floor on any doubt. */
export function admittedStaffAccountFields(
  profile: ActiveReleaseProfile | null | undefined,
): ReadonlySet<string> {
  const floor = new Set<string>(STAFF_ACCOUNT_CORE_FIELDS);
  try {
    if (!profile || profile.signed !== true) return floor;
    const rows = (profile as ProfileWithDataClasses).dataClasses;
    if (!isList(rows)) return floor;
    const row = rows.find((r) => r?.data_class === STAFF_ACCOUNT_DATA_CLASS);
    if (!row || !isList(row.admitted_fields)) return floor;
    const fields = row.admitted_fields.filter(
      (f: unknown): f is string =>
        typeof f === 'string' &&
        Object.prototype.hasOwnProperty.call(STAFF_FIELD_PROPERTIES, f),
    );
    // The signed row is the authority: it may narrow below the floor.
    return new Set(fields);
  } catch {
    return floor;
  }
}

/** DTO properties admitted for one DTO under the given profile. */
export function staffDtoAllowlist(
  kind: StaffDtoKind,
  profile: ActiveReleaseProfile | null | undefined,
): ReadonlySet<string> {
  const allowed = new Set<string>();
  for (const field of admittedStaffAccountFields(profile)) {
    for (const prop of STAFF_FIELD_PROPERTIES[field][kind]) allowed.add(prop);
  }
  return allowed;
}

/**
 * Present (non-undefined) own properties outside the allowlist, sorted. Only
 * property NAMES are returned; values never leave this function.
 */
export function staffFieldsOutsideAllowlist(
  kind: StaffDtoKind,
  body: unknown,
  profile: ActiveReleaseProfile | null | undefined = currentStaffProfile(),
): string[] {
  if (!body || typeof body !== 'object') return [];
  const allowed = staffDtoAllowlist(kind, profile);
  return Object.keys(body as Record<string, unknown>)
    .filter((key) => (body as Record<string, unknown>)[key] !== undefined)
    .filter((key) => !allowed.has(key))
    .sort();
}

/** Service-layer backstop: reject before any read-for-write or effect. */
export function assertStaffV1DataClass(
  kind: StaffDtoKind,
  body: unknown,
  profile: ActiveReleaseProfile | null | undefined = currentStaffProfile(),
): void {
  const rejected = staffFieldsOutsideAllowlist(kind, body, profile);
  if (rejected.length === 0) return;
  throw new DomainException(
    ErrorCode.STAFF_DATA_CLASS_NOT_ADMITTED,
    'One or more staff fields are not collected under the active release profile',
    { fields: rejected },
  );
}

// class-validator constraints are constructed outside Nest DI, so the active
// profile is reached through this source. The default is the fail-closed
// floor (no profile), and only the DI binder below can replace it.
let profileSource: () => ActiveReleaseProfile | null = () => null;

export function currentStaffProfile(): ActiveReleaseProfile | null {
  try {
    return profileSource();
  } catch {
    return null;
  }
}

/** Test seam and binder target; a request can never reach it. */
export function bindStaffV1ProfileSource(
  source: (() => ActiveReleaseProfile | null) | null,
): void {
  profileSource = source ?? (() => null);
}

/**
 * Binds the injected STAFF_DATA_CLASS_PROFILE for the DTO validator. Register in
 * StaffModule providers; an absent provider leaves the fail-closed floor.
 */
@Injectable()
export class StaffV1DataClassProfileBinder implements OnModuleInit {
  constructor(
    @Optional()
    @Inject(STAFF_DATA_CLASS_PROFILE)
    private readonly profile?: ActiveReleaseProfile | null,
  ) {}

  onModuleInit(): void {
    const profile = this.profile ?? null;
    bindStaffV1ProfileSource(() => profile);
  }
}
