import { HttpException, HttpStatus } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';

/**
 * feature-62 SR-001..SR-007: the governed school records. All are school data:
 * every row carries `tenant_id` and the school-leaf `organization_id`.
 */
export type SchoolRecordFamily =
  'staff_department' | 'staff_subject_assignment' | 'developmental_milestone';

export const SCHOOL_RECORD_APPROVERS = 'SCHOOL_RECORD_APPROVERS';

/**
 * SR-003: who the school named to publish a family. A write made on the answer
 * passes its transaction, so a withdrawal cannot slip between the two.
 */
export interface SchoolRecordApprovers {
  isNamedApprover(
    schoolId: string,
    family: SchoolRecordFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

/** Refuses everyone; the feature modules bind the school-named grant. */
export class DenyAllSchoolRecordApprovers implements SchoolRecordApprovers {
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** SR-002: the schools at which a person holds the drafting capability. */
export interface SchoolRecordDrafters {
  draftingSchools(
    tenantId: string,
    actorUserId: string,
  ): Promise<readonly string[]>;
}

/** Default drafting port for a family with no existing capability. */
export class DenyAllSchoolRecordDrafters implements SchoolRecordDrafters {
  draftingSchools(): Promise<readonly string[]> {
    return Promise.resolve([]);
  }
}

export interface SchoolRecordActor {
  tenantId: string;
  userId: string;
}

export interface SchoolRecordScope {
  tenantId: string;
  schoolId: string;
}

/**
 * SR-008: a uuid column matches any letter case but a record key is text, so
 * every `*_id` field is lower-cased before anything is compared or stored.
 */
export function canonicalIds<Input extends object>(input: Input): Input {
  const copy = { ...input };
  for (const [field, value] of Object.entries(input)) {
    if (field.endsWith('_id') && typeof value === 'string') {
      Object.assign(copy, { [field]: value.toLowerCase() });
    }
  }
  return copy;
}

/** A request body plus the school the route's path names. */
export type InSchool<Body> = Body & { school_id: string };

/** The fields every draft carries, whatever the family. */
export interface SchoolRecordDraftInput {
  school_id: string;
  intent_id: string;
  effective_from: string;
  reason: string;
  ends?: boolean;
}

/** The typed columns a family writes (FR-008: no queried fact lives in JSON). */
export type SchoolRecordFields = Partial<
  Pick<
    Prisma.school_record_versionsUncheckedCreateInput,
    | 'staff_id'
    | 'department_id'
    | 'subject_id'
    | 'class_id'
    | 'academic_year_id'
    | 'is_primary'
    | 'role_in_dept'
    | 'domain'
    | 'milestone_name'
    | 'description'
    | 'age_range_months_min'
    | 'age_range_months_max'
    | 'indicators'
    | 'sort_order'
  >
>;

/** What one family adds to the shared lifecycle. */
export interface SchoolRecordRules<Input extends SchoolRecordDraftInput> {
  family: SchoolRecordFamily;
  /** Built from canonical (lower-case) ids only. */
  key(input: Input, scope: SchoolRecordScope): string;
  /**
   * SR-005: true when an existing, unversioned row already holds this key. Asked
   * only after `check`, and never answers for a row of another school.
   */
  existingRow(
    prisma: PrismaService,
    scope: SchoolRecordScope,
    input: Input,
  ): Promise<boolean>;
  /** Validates references inside the school; 404 when one is outside it. */
  check(
    prisma: PrismaService,
    scope: SchoolRecordScope,
    input: Input,
  ): Promise<{
    subjectUserId: string | null;
    fields: SchoolRecordFields;
  }>;
  /** Runs in the publication transaction of a series' first publication. */
  onFirstPublication?(
    tx: Prisma.TransactionClient,
    version: Prisma.school_record_versionsGetPayload<object>,
  ): Promise<void>;
}

const REFUSALS = {
  DRAFT_NOT_ALLOWED: [
    HttpStatus.FORBIDDEN,
    'You may not draft this record for that school',
  ],
  READ_NOT_ALLOWED: [
    HttpStatus.FORBIDDEN,
    'You may not read these records for that school',
  ],
  NOT_SCHOOL_STAFF: [
    HttpStatus.FORBIDDEN,
    'Only an active staff member of that school may draft this record',
  ],
  APPROVER_NOT_NAMED: [
    HttpStatus.FORBIDDEN,
    'Publishing needs a person the school named as approver. Invite a colleague and name them as approver.',
  ],
  SELF_PUBLISH: [
    HttpStatus.FORBIDDEN,
    'The drafter and the staff member concerned may not publish this version',
  ],
  SELF_ASSIGNMENT: [
    HttpStatus.FORBIDDEN,
    'A staff member may not assign themselves',
  ],
  NOT_FOUND: [HttpStatus.NOT_FOUND, 'Record not found in that school'],
  INTENT_REUSED: [
    HttpStatus.CONFLICT,
    'This intent_id was already used for a different request',
  ],
  EXISTING_ROW_UNRECONCILED: [
    HttpStatus.CONFLICT,
    'An existing record already holds this; it cannot be versioned yet',
  ],
  ALREADY_PUBLISHED: [HttpStatus.CONFLICT, 'This version is already published'],
  STALE_VERSION: [HttpStatus.CONFLICT, 'A newer version is already published'],
  VERSION_CONFLICT: [
    HttpStatus.CONFLICT,
    'Another version was drafted at the same time; read and retry',
  ],
} as const;

export type SchoolRecordRefusal = keyof typeof REFUSALS;

/** A stable `SCHOOL_RECORD.*` refusal; the error filter keeps the code. */
export function refuse(reason: SchoolRecordRefusal): HttpException {
  const [status, message] = REFUSALS[reason];
  return new HttpException(
    {
      code: `SCHOOL_RECORD.${reason}`,
      message,
      details:
        reason === 'APPROVER_NOT_NAMED'
          ? { prompt: 'INVITE_AND_NAME_APPROVER' }
          : null,
    },
    status,
  );
}
