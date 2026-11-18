import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiResponse,
} from '@nestjs/swagger';
import { IsISO8601, IsString, Length, isUUID } from 'class-validator';
import {
  StaffBoundaryErrorCode,
  StaffBoundaryException,
} from './staff-boundary-errors';
import {
  StaffHireRecordResponseDto,
  StaffUpdatedRecordResponseDto,
} from './dto/staff-mutation-response.dto';

/**
 * FR-003 (BP-GLOBAL-AC-004): every effectful staff mutation declares its
 * durable idempotency contract. The three staff routes are ZERO_OR_ONE: one
 * Idempotency-Key names one intent, and the shared global
 * IdempotencyInterceptor binds that key to the catalogue operation (method +
 * route), the authenticated actor/tenant/school scope (principal fingerprint)
 * and the semantic digest of body/query/params. A retry of the same request
 * replays the stored response; the same key with different content answers
 * 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST; an unknown outcome stays
 * 409 IDEMPOTENCY_OUTCOME_INDETERMINATE and is never converted to success.
 *
 * The interceptor is inert without a key, so the guard below makes the key
 * mandatory (deny by default) and, when a body carries `intent_id`, requires it
 * to name the same intent as the header.
 */
export const STAFF_MUTATION_CONTRACT_KEY = 'staffMutationContract';

export type StaffMutationOperation =
  | 'staff.create'
  | 'staff.update'
  | 'staff.exit.schedule';

export interface StaffMutationContractDeclaration {
  operation: StaffMutationOperation;
  effect: 'ZERO_OR_ONE';
  key: 'Idempotency-Key';
  intent: 'header-or-matching-body-intent_id';
  binding: readonly ['operation', 'actor', 'tenant', 'school', 'digest'];
  reuseCode: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST';
  indeterminateCode: 'IDEMPOTENCY_OUTCOME_INDETERMINATE';
}

export function staffMutationContract(
  operation: StaffMutationOperation,
): StaffMutationContractDeclaration {
  return {
    operation,
    effect: 'ZERO_OR_ONE',
    key: 'Idempotency-Key',
    intent: 'header-or-matching-body-intent_id',
    binding: ['operation', 'actor', 'tenant', 'school', 'digest'],
    reuseCode: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    indeterminateCode: 'IDEMPOTENCY_OUTCOME_INDETERMINATE',
  };
}

type ContractRequest = {
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  staffMutationIntent?: string;
};

/** Read the single declared key (standard header first, legacy alias second). */
export function readStaffIntentKey(
  headers: ContractRequest['headers'],
): string | undefined {
  const raw = headers['idempotency-key'] ?? headers['x-idempotency-key'];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' && value.trim() !== ''
    ? value.trim()
    : undefined;
}

@Injectable()
export class StaffMutationContractGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<ContractRequest>();
    const key = readStaffIntentKey(req.headers ?? {});
    if (!key) {
      throw new StaffBoundaryException(
        StaffBoundaryErrorCode.IDEMPOTENCY_KEY_REQUIRED,
        'The Idempotency-Key header is required for this operation.',
      );
    }
    // Intent ids are stored in uuid columns (e.g. hr_exit_transitions).
    if (!isUUID(key)) {
      throw new StaffBoundaryException(
        StaffBoundaryErrorCode.IDEMPOTENCY_KEY_INVALID,
        'The Idempotency-Key header must be a UUID.',
      );
    }
    const body = req.body;
    const bodyIntent =
      body && typeof body === 'object'
        ? (body as Record<string, unknown>).intent_id
        : undefined;
    if (bodyIntent !== undefined && bodyIntent !== key) {
      throw new StaffBoundaryException(
        StaffBoundaryErrorCode.IDEMPOTENCY_KEY_INVALID,
        'The body intent_id must name the same intent as the Idempotency-Key.',
      );
    }
    req.staffMutationIntent = key;
    return true;
  }
}

/** The guard has run, so the intent is always present on a contract route. */
export function staffMutationIntent(req: unknown): string {
  const intent = (req as ContractRequest).staffMutationIntent;
  if (!intent) {
    throw new StaffBoundaryException(
      StaffBoundaryErrorCode.IDEMPOTENCY_KEY_REQUIRED,
      'The Idempotency-Key header is required for this operation.',
    );
  }
  return intent;
}

function contractDecorators(operation: StaffMutationOperation) {
  return [
    SetMetadata(STAFF_MUTATION_CONTRACT_KEY, staffMutationContract(operation)),
    UseGuards(StaffMutationContractGuard),
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description:
        'UUID naming one intent (ZERO_OR_ONE). Reusing it with different content answers 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.',
    }),
    ApiResponse({ status: 428, description: 'Idempotency-Key is required' }),
    ApiConflictResponse({
      description:
        'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST, or IDEMPOTENCY_OUTCOME_INDETERMINATE while a prior outcome is unknown',
    }),
  ];
}

/** Statement returned by POST /staff: a hire never grants application access. */
export class EmploymentRelationshipsStaffHireAccessDto {
  @ApiProperty({ enum: [false] })
  granted!: false;

  @ApiProperty({ enum: [0] })
  grants_created!: 0;

  @ApiProperty({ type: String, nullable: true })
  requested_role!: string | null;

  @ApiProperty({
    enum: [false],
    description: 'No proposal table exists yet; the requested role is not stored',
  })
  proposal_persisted!: false;

  @ApiProperty({ example: 'POST /user-roles' })
  grant_operation!: 'POST /user-roles';
}

export class EmploymentRelationshipsStaffHireResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: EmploymentRelationshipsStaffHireAccessDto })
  access!: EmploymentRelationshipsStaffHireAccessDto;
}

/** Query of DELETE /staff/:id — the exit is scheduled, never immediate erasure. */
export class EmploymentRelationshipsStaffExitQueryDto {
  @ApiProperty({ description: 'Effective instant (ISO 8601 with offset)' })
  @IsISO8601({ strict: true })
  effective_at!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason!: string;
}

export class EmploymentRelationshipsStaffExitResponseDto {
  @ApiProperty({ format: 'uuid' })
  transition_id!: string;

  @ApiProperty({ format: 'uuid' })
  employment_id!: string;

  @ApiProperty({ format: 'uuid' })
  staff_id!: string;

  @ApiProperty({ enum: ['scheduled', 'cancelled', 'effected'] })
  state!: 'scheduled' | 'cancelled' | 'effected';

  @ApiProperty({ type: String, format: 'date-time' })
  effective_at!: string;

  @ApiProperty({ description: 'True once grants/sessions were fenced' })
  fenced!: boolean;
}

export const ApiStaffCreatedContract = () =>
  applyDecorators(
    ...contractDecorators('staff.create'),
    ApiOperation({
      summary: 'Hire a staff member (creates no role grant; use POST /user-roles)',
    }),
    ApiCreatedResponse({
      description: 'Staff record created; access.granted is always false',
      type: StaffHireRecordResponseDto,
    }),
    ApiResponse({ status: 400, description: 'Invalid input data' }),
  );

export const ApiStaffUpdateOkContract = () =>
  applyDecorators(
    ...contractDecorators('staff.update'),
    ApiOperation({ summary: 'Update a staff member' }),
    ApiOkResponse({
      description: 'Staff member updated successfully',
      type: StaffUpdatedRecordResponseDto,
    }),
    ApiResponse({ status: 400, description: 'Invalid input data' }),
    ApiResponse({ status: 404, description: 'Staff member not found' }),
  );

export const ApiStaffExitOkContract = () =>
  applyDecorators(
    ...contractDecorators('staff.exit.schedule'),
    ApiOperation({
      summary:
        'Schedule a cancellable staff exit; grants/sessions are fenced at its effective instant and history is retained',
    }),
    ApiOkResponse({
      description: 'Exit transition scheduled (or fenced when already due)',
      type: EmploymentRelationshipsStaffExitResponseDto,
    }),
    ApiResponse({ status: 404, description: 'Staff member not found' }),
    ApiResponse({
      status: 409,
      description: 'No active employment, or an exit is already scheduled',
    }),
  );

/** Wrap any create outcome with the explicit no-access statement (US-17.2). */
export function withNoAccessGranted<T extends object>(
  created: T,
  requestedRole: string | null | undefined,
): T & { access: EmploymentRelationshipsStaffHireAccessDto } {
  return {
    ...created,
    access: {
      granted: false,
      grants_created: 0,
      requested_role: requestedRole ?? null,
      proposal_persisted: false,
      grant_operation: 'POST /user-roles',
    },
  };
}
