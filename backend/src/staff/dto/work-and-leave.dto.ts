/**
 * Contract for the staff work, time and leave operations (feature 43,
 * BPA-WORK-AND-LEAVE): request DTOs, the HTTP exception that carries the
 * working-label error codes, the actor decorator and the role sets.
 *
 * Every effectful body carries `intent_id` (durable replay by unique
 * (tenant, intent) plus a semantic digest). Unknown fields are refused by the
 * global ValidationPipe (forbidNonWhitelisted), which is also how
 * `supporting_document_url`, location and biometric fields are kept out.
 */
import {
  applyDecorators,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Param,
  ParseUUIDPipe,
  RequestMapping,
  RequestMethod,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiResponse,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  Validate,
  ValidateNested,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import type { Request } from 'express';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { Roles } from '../../auth/roles.decorator';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import {
  ERROR_RESPONSES,
  OP_RESPONSES,
  WlErrorEnvelopeDto,
} from './work-and-leave-responses.dto';
import { APP_ROLES, type AppRole } from '../../auth/app-roles';
import {
  WL_CODES,
  WlPolicyError,
  CAPTURE_CHANNELS,
  assertNoMonitoringFields,
  dbErrorCode,
  type WlSignal,
} from '../../common/graph-work-and-leave-policy-helper';

// ─────────────────────────────── actor and routes ───────────────────────────────

/** Feature flag key evaluated server-side; unknown or off means "absent". */
export const WL_HR_FLAG = 'staff.hr.enabled';

/** The authenticated caller; tenant and user come from the verified JWT only. */
export interface WlActor {
  tenantId: string;
  userId: string;
}

/** Principal bound to the verified token; never taken from the request body. */
export const Wl = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): WlActor => {
    const req = ctx.switchToHttp().getRequest<Request>();
    const tenantId = req.user?.tenant_id;
    const userId = req.user?.sub;
    if (!tenantId || !userId) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return { tenantId, userId };
  },
);

/** `:id` route parameter that must be a UUID. */
export const Id = (name = 'id') => Param(name, ParseUUIDPipe);

const HTTP: Record<'GET' | 'POST' | 'PUT', RequestMethod> = {
  GET: RequestMethod.GET,
  POST: RequestMethod.POST,
  PUT: RequestMethod.PUT,
};

/**
 * One decorator per route: HTTP verb and path, role gate, Swagger summary AND
 * the response contract. Roles are only the coarse gate; scope, relationship
 * and separation of duties are decided in the helper against tenant and
 * leaf-school predicates. A route without roles is self-service (any
 * authenticated principal): the helper then proves the caller is the subject or
 * a manager of the subject's leaf.
 *
 * The success type comes from OP_RESPONSES and the refusals from the spec's
 * error contract, declared here once so no controller grows a decorator per
 * status and every operation publishes the same, typed envelope.
 */
export type RoleSet = 'HR' | 'MANAGER' | 'PAYROLL';

/**
 * Statuses an operation can answer with, by verb. 403 is always possible: the
 * role gate, a separation-of-duties rule, or @Wl() refusing a token that
 * carries no tenant.
 */
const refusalStatuses = (method: keyof typeof HTTP) => [
  400,
  401,
  403,
  404,
  ...(method === 'GET' ? [] : [409, 422]),
  429,
  503,
];

/** Published path parameters: ids are UUIDs, a version is a positive integer. */
const pathParams = (path: string) =>
  [...path.matchAll(/:(\w+)/g)].map(([, name]) =>
    name === 'version'
      ? ApiParam({ name, schema: { type: 'integer', minimum: 1 } })
      : name === 'channel'
        ? ApiParam({ name, type: 'string', enum: [...CAPTURE_CHANNELS] })
        : ApiParam({ name, type: 'string', format: 'uuid' }),
  );

export const Op = (
  route: `${keyof typeof HTTP} ${string}`,
  summary: string,
  roleSet?: RoleSet,
  deprecated = false,
) => {
  const [method, path] = route.split(' ') as [keyof typeof HTTP, string];
  const success = OP_RESPONSES[route];
  return applyDecorators(
    RequestMapping({ method: HTTP[method], path }),
    ApiOperation({ summary, deprecated }),
    ...pathParams(path),
    roleSet ? Roles(...ROLE_SETS[roleSet]) : SkipRoles(),
    ...(success
      ? [
          ApiResponse({
            status: method === 'POST' ? 201 : 200,
            description:
              'The operation succeeded (or replayed its committed result)',
            type: success.type,
            isArray: success.isArray,
          }),
        ]
      : []),
    ...refusalStatuses(method).map((status) =>
      ApiResponse({
        status,
        description: ERROR_RESPONSES[status],
        type: WlErrorEnvelopeDto,
      }),
    ),
  );
};

const A = APP_ROLES;
/** Run HR: terms, capture settings, criteria, leave policy and ledger. */
export const HR_ROLES: AppRole[] = [
  A.ADMIN,
  A.SCHOOL_ADMIN,
  A.PRINCIPAL,
  A.OWNER,
  A.SCHOOL_OWNER,
  A.ORG_ADMIN,
];
/** Line management: schedules, timesheets, assessments, leave decisions. */
export const MANAGER_ROLES: AppRole[] = [
  ...HR_ROLES,
  A.DEPUTY_PRINCIPAL,
  A.HOD,
  A.HOD_TVET,
  A.DEPARTMENT_CHAIR,
  A.DEAN,
];
/** Payroll preparers admit approved inputs. */
export const PAYROLL_ROLES: AppRole[] = [...HR_ROLES, A.BURSAR, A.FINANCE];

const ROLE_SETS: Record<RoleSet, AppRole[]> = {
  HR: HR_ROLES,
  MANAGER: MANAGER_ROLES,
  PAYROLL: PAYROLL_ROLES,
};

// ───────────────────────────────── error contract ─────────────────────────────────

/**
 * DomainException carrying a working-label code and its own HTTP status. The
 * shared registry (error-codes.ts) is registered by feature 53; until then
 * these labels travel in the body so clients can discriminate by code.
 */
export class WorkLeaveException extends DomainException {
  constructor(
    code: string,
    private readonly httpStatus: number,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(code as ErrorCode, message, details);
  }

  override getStatus(): number {
    return this.httpStatus;
  }
}

/** Translate a policy refusal into the HTTP contract (signal kept for logs). */
export function toWorkLeaveException(error: WlPolicyError): WorkLeaveException {
  return new WorkLeaveException(
    error.code,
    error.status,
    error.message,
    Object.keys(error.details).length > 0 ? error.details : undefined,
  );
}

/** How a database refusal reads for the operation that hit it. */
export interface Refusals {
  stale?: [code: string, message: string];
  overlap?: [code: string, message: string];
  check?: [code: string, message: string];
}

/**
 * Turn a policy refusal or a database refusal into the HTTP contract. Unique
 * violations lose a compare-and-swap (409), exclusion violations are an overlap
 * (409), CHECK violations are 422 and append-only trigger refusals are 409.
 * Anything else is returned untouched so the global filter reports it.
 */
export function translateWorkLeaveError(
  error: unknown,
  refusals: Refusals = {},
  onSignal: (signal: WlSignal, details: Record<string, unknown>) => void = () =>
    undefined,
): unknown {
  if (error instanceof WorkLeaveException) return error;
  if (error instanceof WlPolicyError) {
    if (error.signal) onSignal(error.signal, error.details);
    return toWorkLeaveException(error);
  }
  const sqlstate = dbErrorCode(error);
  const [staleCode, staleMessage] = refusals.stale ?? [
    WL_CODES.INTENT_CONFLICT,
    'The record changed or already exists.',
  ];
  if (sqlstate === '23505' || sqlstate === 'P2002') {
    return new WorkLeaveException(staleCode, 409, staleMessage);
  }
  if (sqlstate === '23P01') {
    const [code, message] = refusals.overlap ?? [staleCode, staleMessage];
    onSignal('conflicting_effective_terms', { sqlstate });
    return new WorkLeaveException(code, 409, message);
  }
  if (sqlstate === '23514' || sqlstate === '23000') {
    const [code, message] = refusals.check ?? [
      WL_CODES.PAYLOAD_INVALID,
      'The request violates a rule of the record.',
    ];
    return new WorkLeaveException(
      code,
      sqlstate === '23000' ? 409 : 422,
      message,
    );
  }
  return error;
}

/**
 * Ordinary staff and attendance payloads request and store no location or
 * biometric data (FR-008, FR-009): a payload carrying such a field is refused
 * outright as a 400, never silently trimmed.
 */
export function refuseMonitoringFields(payload: object): void {
  try {
    assertNoMonitoringFields(payload as Record<string, unknown>);
  } catch (error) {
    throw translateWorkLeaveError(error);
  }
}

/**
 * Fail-closed admission shared by every new operation of the family: absent
 * (a byte-identical 404, RELEASE.OPERATION.DISABLED) unless the server-evaluated
 * flag is on for the tenant; a flag store that cannot answer is "authority
 * unavailable" (503), never an implicit yes.
 */
export async function assertHrAdmitted(
  flags: { isEnabled(key: string, tenantId?: string): Promise<boolean> },
  tenantId: string,
): Promise<void> {
  let enabled: boolean;
  try {
    enabled = await flags.isEnabled(WL_HR_FLAG, tenantId);
  } catch {
    throw new WorkLeaveException(
      WL_CODES.AUTHORITY_UNAVAILABLE,
      503,
      'This operation is temporarily unavailable.',
    );
  }
  if (!enabled) {
    throw new WorkLeaveException(
      WL_CODES.DISABLED,
      404,
      'This operation is not available.',
    );
  }
}

export type { WlSignal };
export { WL_CODES, WlPolicyError };

// ───────────────────────────────── shared validators ─────────────────────────────────

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAYS = /^\d{1,4}(\.\d{1,2})?$/;
const SIGNED_DAYS = /^-?\d{1,4}(\.\d{1,2})?$/;

/** A school-local calendar day, `YYYY-MM-DD`. */
const SchoolDate = (description: string, optional = false) =>
  applyDecorators(
    optional
      ? ApiPropertyOptional({ description, example: '2026-03-02' })
      : ApiProperty({ description, example: '2026-03-02' }),
    ...(optional ? [IsOptional()] : []),
    IsString(),
    Matches(DATE, { message: 'must be a YYYY-MM-DD calendar day' }),
  );

const Intent = () =>
  applyDecorators(
    ApiProperty({
      description:
        'Client-generated intent id: a retry of the same intent returns the committed result',
      format: 'uuid',
    }),
    IsUUID(),
  );

/**
 * A reference is an identifier, never a link: URLs do not belong in generic
 * fields (BLUEPRINT 8.1). Testing for "://" alone lets `data:`, `javascript:`,
 * `mailto:` and protocol-relative `//host/x` through, so the rule is: no
 * scheme prefix (`letters:`), no leading `//`, no control characters and no
 * leading or trailing whitespace. Non-ASCII letters stay valid. The migration
 * repeats this exact rule in `wl_is_reference` for direct-SQL writers.
 */
export const NOT_A_URL =
  /^(?=\S)(?![A-Za-z][A-Za-z0-9+.-]*:)(?!\/\/)[^\p{Cc}]*\S$/u;
export const NotUrl = () =>
  Matches(NOT_A_URL, {
    message: 'must be a plain reference: no URL, scheme or control characters',
  });

const Ref = (description: string) =>
  applyDecorators(
    ApiPropertyOptional({ description, maxLength: 200 }),
    IsOptional(),
    IsString(),
    MaxLength(200),
    NotUrl(),
  );

// ───────────────────────────── employment terms and notice ─────────────────────────────

export class TermVersionDto {
  @ApiProperty({
    description: 'Version the edit is based on (0 for the first version)',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expected_version!: number;

  @SchoolDate('First effective day (omit when correcting a version)', true)
  effective_from?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    description: 'Last effective day, inclusive',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @Matches(DATE, { message: 'must be a YYYY-MM-DD calendar day' })
  effective_to?: string | null;

  @ApiPropertyOptional({
    description: 'Version to correct instead of changing terms',
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  corrects_version?: number;

  @Ref('Schedule reference')
  schedule_ref?: string;

  @Ref('Work-location reference')
  location_ref?: string;

  @Ref('Compensation reference (no amounts are stored here)')
  compensation_ref?: string;

  @Ref('Benefits reference')
  benefits_ref?: string;

  @Ref('Reference to the employee notice served for this version')
  notice_ref?: string;

  @ApiProperty({ description: 'Reason for the change', maxLength: 1000 })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  reason!: string;

  @Intent()
  intent_id!: string;
}

export class TermVersionQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Return versions older than this version number',
    minimum: 1,
    maximum: 2147483647,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  after_version?: number;
}

export class NoticeAckDto {
  @ApiProperty({ enum: ['NOTICE', 'ACCEPTANCE'] })
  @IsEnum(['NOTICE', 'ACCEPTANCE'])
  kind!: 'NOTICE' | 'ACCEPTANCE';

  @Intent()
  intent_id!: string;
}

// ───────────────────────────────── schedules ─────────────────────────────────

export class ShiftDto {
  @ApiProperty({
    description: 'ISO weekday, Monday = 1',
    minimum: 1,
    maximum: 7,
  })
  @IsInt()
  @Min(1)
  @Max(7)
  weekday!: number;

  @ApiProperty({ example: '08:00' })
  @IsString()
  @Matches(CLOCK)
  starts_at!: string;

  @ApiProperty({ example: '16:30' })
  @IsString()
  @Matches(CLOCK)
  ends_at!: string;
}

export class ScheduleDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({
    description: 'Latest schedule version the caller saw (0 if none)',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expected_version!: number;

  @SchoolDate('First effective day')
  effective_from!: string;

  @ApiProperty({ type: [ShiftDto], maxItems: 28 })
  @IsArray()
  @ArrayMaxSize(28)
  @ValidateNested({ each: true })
  @Type(() => ShiftDto)
  shifts!: ShiftDto[];

  @Intent()
  intent_id!: string;
}

export class SchedulePublishDto {
  @ApiProperty({
    description: 'Reference to the notice given to the employee',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  @NotUrl()
  notice_ref!: string;

  @Intent()
  intent_id!: string;
}

// ─────────────────────────── capture capability and time ───────────────────────────

export const CAPTURE_CHANNEL_VALUES = [
  'MANUAL',
  'QR',
  'CARD',
  'LOCATION',
  'BIOMETRIC',
];

export class CapabilityDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school the setting applies to',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty()
  @IsBoolean()
  enabled!: boolean;

  @ApiPropertyOptional({
    description: 'Accepted privacy impact assessment id',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @NotUrl()
  impact_assessment_id?: string;

  @ApiPropertyOptional({
    description: 'Accessible alternative id',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @NotUrl()
  accessible_alternative_id?: string;
}

export class ManualEntryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Employee; defaults to the caller',
  })
  @IsOptional()
  @IsUUID()
  staff_id?: string;

  @ApiProperty({ description: 'When the event happened (ISO 8601 instant)' })
  @IsDateString()
  observed_at!: string;

  @ApiProperty({
    description: 'How uncertain the time is, in whole seconds',
    minimum: 0,
    maximum: 604800,
  })
  @IsInt()
  @Min(0)
  @Max(604800)
  uncertainty_seconds!: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Earlier entry this one corrects',
  })
  @IsOptional()
  @IsUUID()
  corrects_id?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @Intent()
  intent_id!: string;
}

// ───────────────────────────────── timesheets ─────────────────────────────────

export class TimesheetPrepareDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @SchoolDate('First day of the period')
  period_start!: string;

  @SchoolDate('Last day of the period (at most 62 days)')
  period_end!: string;

  @Intent()
  intent_id!: string;
}

export class TimesheetReviewDto {
  @ApiPropertyOptional({ description: 'Disputed entries were reviewed' })
  @IsOptional()
  @IsBoolean()
  disputed_entries?: boolean;

  @ApiPropertyOptional({ description: 'Leave overlap was reviewed' })
  @IsOptional()
  @IsBoolean()
  leave_overlap?: boolean;

  @ApiPropertyOptional({
    description: 'Unresolved days were reviewed and accepted as unapproved',
  })
  @IsOptional()
  @IsBoolean()
  unresolved_days?: boolean;
}

export class TimesheetDecisionDto {
  @ApiProperty({
    description: 'Current version the approver reviewed',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiPropertyOptional({ type: TimesheetReviewDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => TimesheetReviewDto)
  review?: TimesheetReviewDto;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;

  @Intent()
  intent_id!: string;
}

export class TimesheetCorrectionEntryDto {
  @SchoolDate('Day being corrected')
  date!: string;

  @ApiProperty({
    description: 'Minutes approved for the day',
    minimum: 0,
    maximum: 1440,
  })
  @IsInt()
  @Min(0)
  @Max(1440)
  approved_minutes!: number;
}

export class TimesheetCorrectionDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ type: [TimesheetCorrectionEntryDto], maxItems: 93 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(93)
  @ValidateNested({ each: true })
  @Type(() => TimesheetCorrectionEntryDto)
  entries!: TimesheetCorrectionEntryDto[];

  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  reason!: string;

  @Intent()
  intent_id!: string;
}

// ────────────────────────────────────── leave ──────────────────────────────────────

export class LeaveDecisionDto {
  @ApiProperty({
    description: 'Request version the decider reviewed',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ enum: ['APPROVED', 'PARTIAL', 'REJECTED'] })
  @IsEnum(['APPROVED', 'PARTIAL', 'REJECTED'])
  decision!: 'APPROVED' | 'PARTIAL' | 'REJECTED';

  @ApiPropertyOptional({
    description: 'Days granted by a PARTIAL decision, e.g. "2.00"',
  })
  @IsOptional()
  @IsString()
  @Matches(DAYS)
  approved_days?: string;

  @ApiPropertyOptional({
    description: 'Required for REJECTED and PARTIAL',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @Intent()
  intent_id!: string;
}

export class LeaveTypeRuleDto {
  @ApiProperty({
    description: 'Leave type code supplied by the employer',
    maxLength: 50,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  code!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  label!: string;

  @ApiProperty()
  @IsBoolean()
  half_days_allowed!: boolean;

  @ApiPropertyOptional({
    enum: [
      'HEALTH',
      'PREGNANCY',
      'DISABILITY',
      'FAMILY',
      'BEREAVEMENT',
      'OTHER',
    ],
  })
  @IsOptional()
  @IsEnum([
    'HEALTH',
    'PREGNANCY',
    'DISABILITY',
    'FAMILY',
    'BEREAVEMENT',
    'OTHER',
  ])
  evidence_category?: string;

  @ApiPropertyOptional({ enum: ['PAID', 'UNPAID', 'PARTIAL'] })
  @IsOptional()
  @IsEnum(['PAID', 'UNPAID', 'PARTIAL'])
  pay_effect?: string;

  @ApiPropertyOptional({
    description: 'Days of notice required',
    minimum: 0,
    maximum: 366,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(366)
  notice_days?: number;

  @ApiPropertyOptional({
    description:
      'Annual accrual, e.g. "21.00"; accrual is posted, not automatic',
  })
  @IsOptional()
  @IsString()
  @Matches(DAYS)
  annual_accrual_days?: string;
}

export class LeavePolicyDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school the policy applies to',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Latest policy version the caller saw (0 if none)',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expected_version!: number;

  @SchoolDate('First effective day')
  effective_from!: string;

  @ApiProperty({ type: [LeaveTypeRuleDto], maxItems: 30 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => LeaveTypeRuleDto)
  leave_types!: LeaveTypeRuleDto[];

  @ApiProperty({
    description: 'Reference to the signed employer policy',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  authority_ref!: string;

  @Intent()
  intent_id!: string;
}

export class LedgerEntryDto {
  @ApiProperty({ maxLength: 50 })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  leave_type!: string;

  @ApiProperty({ enum: ['ACCRUAL', 'ADJUSTMENT', 'EXPIRY'] })
  @IsEnum(['ACCRUAL', 'ADJUSTMENT', 'EXPIRY'])
  entry_type!: 'ACCRUAL' | 'ADJUSTMENT' | 'EXPIRY';

  @ApiProperty({
    description: 'Signed exact decimal days, e.g. "21.00" or "-1.50"',
  })
  @IsString()
  @Matches(SIGNED_DAYS)
  days!: string;

  @SchoolDate('Day the entry takes effect')
  effective_on!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  policy_version_id?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;

  @Intent()
  intent_id!: string;
}

export class EmergencyRecordDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ maxLength: 50 })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  leave_type!: string;

  @SchoolDate('First day')
  start_date!: string;

  @SchoolDate('Last day')
  end_date!: string;

  @ApiProperty({
    description: 'Paper form reference (minimum identity only)',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  @NotUrl()
  paper_ref!: string;

  @Intent()
  intent_id!: string;
}

export class ReconcileDto {
  @Intent()
  intent_id!: string;
}

// ───────────────────────────────── performance ─────────────────────────────────

export const ASSESSMENT_SOURCE_KINDS = [
  'ABSENCE_RECORD',
  'OBSERVATION_NOTES',
  'TIMESHEET_VERSION',
  'LEAVE_REQUEST_VERSION',
  'STUDENT_FEEDBACK',
  'GUARDIAN_FEEDBACK',
];

export class CriterionDto {
  @ApiProperty({ maxLength: 50 })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  code!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  label!: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}

export class CriteriaDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expected_version!: number;

  @SchoolDate('First effective day')
  effective_from!: string;

  @ApiProperty({ type: [CriterionDto], maxItems: 50 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CriterionDto)
  criteria!: CriterionDto[];

  @ApiProperty({ enum: ASSESSMENT_SOURCE_KINDS, isArray: true, maxItems: 10 })
  @IsArray()
  @ArrayMaxSize(10)
  @IsEnum(ASSESSMENT_SOURCE_KINDS, { each: true })
  permitted_sources!: string[];

  @Intent()
  intent_id!: string;
}

export class SourceRefDto {
  @ApiProperty({ enum: ASSESSMENT_SOURCE_KINDS })
  @IsString()
  @MaxLength(50)
  @IsEnum(ASSESSMENT_SOURCE_KINDS)
  kind!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  id!: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;
}

/**
 * Ratings are one short value per criterion code: a bounded plain object whose
 * values are finite numbers or short labels. Which codes are valid depends on
 * the criteria version and is decided where that version is loaded.
 */
const RATING_NUMBER_MAX = 1000;
const RATING_TEXT_MAX = 100;
const RATINGS_MAX = 50;
export const IsRatings = () =>
  applyDecorators(
    IsObject(),
    Validate(RatingsShape, { message: 'must be 1 to 50 short ratings' }),
  );

@ValidatorConstraint({ name: 'ratingsShape', async: false })
class RatingsShape implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return false;
    }
    const entries = Object.entries(value);
    return (
      entries.length >= 1 &&
      entries.length <= RATINGS_MAX &&
      entries.every(
        ([code, v]) =>
          code.length >= 1 &&
          code.length <= 50 &&
          ((typeof v === 'number' &&
            Number.isFinite(v) &&
            Math.abs(v) <= RATING_NUMBER_MAX) ||
            (typeof v === 'string' &&
              v.trim().length > 0 &&
              v.length <= RATING_TEXT_MAX)),
      )
    );
  }
}

export class AssessmentDto {
  @ApiProperty({ format: 'uuid', description: 'Employee being assessed' })
  @IsUUID()
  staff_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Required when correcting an assessment',
  })
  @IsOptional()
  @IsUUID()
  assessment_id?: string;

  @ApiProperty({
    description: 'Criteria version the assessor used',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  criteria_version!: number;

  @ApiProperty({ enum: ['PERFORMANCE_REVIEW', 'DEVELOPMENT'] })
  @IsString()
  @MaxLength(50)
  @IsEnum(['PERFORMANCE_REVIEW', 'DEVELOPMENT'])
  purpose!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description:
      'Rating per criterion code of the criteria version: a number or a short label',
    maxProperties: 50,
  })
  @IsRatings()
  ratings!: Record<string, number | string>;

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  reasons!: string;

  @ApiProperty({ type: [SourceRefDto], maxItems: 20 })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => SourceRefDto)
  sources!: SourceRefDto[];

  @ApiProperty({
    description: 'Latest assessment version the caller saw (0 for a new one)',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expected_version!: number;

  @ApiPropertyOptional({
    minimum: 1,
    description: 'Earlier version this one corrects',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  corrects_version?: number;

  @ApiPropertyOptional({
    description: 'The assessor declares a conflict with the employee',
  })
  @IsOptional()
  @IsBoolean()
  declared_conflict?: boolean;

  @Intent()
  intent_id!: string;
}

export class AssessmentResponseDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  assessment_version!: number;

  @ApiProperty({ enum: ['RESPONSE', 'ACCOMMODATION'] })
  @IsEnum(['RESPONSE', 'ACCOMMODATION'])
  kind!: 'RESPONSE' | 'ACCOMMODATION';

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body!: string;

  @Intent()
  intent_id!: string;
}

export class AssessmentAppealDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  assessment_version!: number;

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body!: string;

  @Intent()
  intent_id!: string;
}

// ────────────────────────────────────── payroll ──────────────────────────────────────

export class PayrollTimeInputDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Frozen payroll cohort (owned by BPA-PAYROLL)',
  })
  @IsUUID()
  cohort_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ enum: ['TIMESHEET', 'LEAVE'] })
  @IsEnum(['TIMESHEET', 'LEAVE'])
  source_kind!: 'TIMESHEET' | 'LEAVE';

  @ApiProperty({
    format: 'uuid',
    description: 'Approved timesheet version id, or leave decision id',
  })
  @IsUUID()
  source_id!: string;

  @ApiProperty({
    description: 'Exact calculation policy reference',
    maxLength: 200,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  policy_ref!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Earlier input this one adjusts',
  })
  @IsOptional()
  @IsUUID()
  adjusts_id?: string;

  @Intent()
  intent_id!: string;
}
