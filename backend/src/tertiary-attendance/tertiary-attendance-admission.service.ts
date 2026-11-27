import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  holdsTertiaryAttendanceCapability,
  TERTIARY_ATTENDANCE_CAPABILITIES,
  type TertiaryAttendanceCapability,
} from '../common/capabilities/tertiary-attendance.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  attendanceActivation,
  type TertiaryAttendanceFlags,
} from './tertiary-attendance-activation.helper';
import {
  captureMethodGate,
  type MethodApprovals,
} from './tertiary-attendance-method-gate.helper';

/**
 * FR-001 / US-85.1 / FR-010: one admission decision for every tertiary
 * attendance operation, taken before any domain read:
 *   1. attendanceActivation(flags)  - course attendance on its own flag;
 *   2. captureMethodGate            - only when the operation names a method;
 *   3. holdsTertiaryAttendanceCapability - capability, never role rank.
 * A denial never reads a session, learner or reader, so it cannot reveal
 * whether one exists.
 */
export const TERTIARY_ATTENDANCE_FLAG_SOURCE = Symbol(
  'TERTIARY_ATTENDANCE_FLAG_SOURCE',
);

export interface TertiaryAttendanceFlagSource {
  flags(): Readonly<TertiaryAttendanceFlags>;
  methodApprovals(): Readonly<MethodApprovals>;
}

/**
 * No owner decision and no approved tertiary release profile exist
 * (FULL_SCOPE_PROPOSAL_UNAPPROVED), so every flag and every method approval is
 * off. There is deliberately no environment switch that can turn them on.
 */
export class DenyAllTertiaryAttendanceFlagSource implements TertiaryAttendanceFlagSource {
  flags(): Readonly<TertiaryAttendanceFlags> {
    return Object.freeze({
      courseAttendance: false,
      biometric: false,
      examEligibilityBar: false,
      warnings: false,
      guardianDisclosure: false,
    });
  }

  methodApprovals(): Readonly<MethodApprovals> {
    return Object.freeze({ qr: false, nfc: false, biometric: false });
  }
}

export const TERTIARY_ATTENDANCE_FLAG_SOURCE_PROVIDER = {
  provide: TERTIARY_ATTENDANCE_FLAG_SOURCE,
  useClass: DenyAllTertiaryAttendanceFlagSource,
};

export interface TertiaryAttendanceAdmissionInput {
  /** Capture method, when the operation is method-gated (FR-010). */
  readonly method?: string;
  /** Roles effective for the caller in the target school. */
  readonly roles: readonly string[];
}

@Injectable()
export class TertiaryAttendanceAdmissionService {
  private readonly logger = new Logger(TertiaryAttendanceAdmissionService.name);

  constructor(
    @Inject(TERTIARY_ATTENDANCE_FLAG_SOURCE)
    private readonly source: TertiaryAttendanceFlagSource,
  ) {}

  /** Throws the registered denial; returns only when the operation is admitted. */
  assertAdmitted(
    operation: TertiaryAttendanceCapability | string,
    input: TertiaryAttendanceAdmissionInput,
  ): void {
    const flags = this.source.flags();
    const activation = attendanceActivation(flags);
    if (activation.denial)
      this.deny(operation, activation.denial, 'courseAttendance');

    if (
      !(TERTIARY_ATTENDANCE_CAPABILITIES as readonly string[]).includes(
        operation,
      )
    ) {
      this.deny(
        operation,
        ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
        'operation.unknown',
      );
    }

    if (input.method !== undefined) {
      const gate = captureMethodGate(
        input.method,
        this.source.methodApprovals(),
        flags,
      );
      if (!gate.allowed) {
        this.deny(
          operation,
          gate.code ?? ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED,
          gate.missing,
        );
      }
    }

    if (!holdsTertiaryAttendanceCapability(input.roles, operation)) {
      // OWNER-GRANT-001 is undecided: no role holds any capability yet.
      this.deny(
        operation,
        ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
        'capability.grant',
      );
    }
  }

  private deny(
    operation: string,
    code: ErrorCode,
    missing: string | null,
  ): never {
    // No tenant, school, session, learner or reader identifier is logged.
    this.logger.warn(
      `tertiary attendance denied: operation=${operation} code=${code}`,
    );
    throw new DomainException(
      code,
      'This tertiary attendance operation is not enabled',
      missing ? { missing } : undefined,
    );
  }
}

export const TERTIARY_ATTENDANCE_OPERATION_KEY =
  'tertiary-attendance-operation';

export interface TertiaryAttendanceOperationMetadata {
  readonly operation: TertiaryAttendanceCapability;
  readonly method?: string;
}

/** Declares the capability (and optional fixed method) a route performs. */
export const TertiaryAttendanceOperation = (
  operation: TertiaryAttendanceCapability,
  method?: string,
) =>
  SetMetadata(TERTIARY_ATTENDANCE_OPERATION_KEY, {
    operation,
    method,
  } satisfies TertiaryAttendanceOperationMetadata);

/**
 * Runs after SupabaseGuard + RolesGuard and BEFORE the ValidationPipe, so a
 * disabled operation answers one denial before any DTO validation, domain read
 * or store call. A route with no declared operation is refused (deny by
 * default). Services repeat assertAdmitted with the school-effective roles.
 */
@Injectable()
export class TertiaryAttendanceAdmissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly admission: TertiaryAttendanceAdmissionService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const meta =
      this.reflector.getAllAndOverride<TertiaryAttendanceOperationMetadata>(
        TERTIARY_ATTENDANCE_OPERATION_KEY,
        [context.getHandler(), context.getClass()],
      );
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const roles = (request.authorizedRoles ?? []) as readonly string[];
    this.admission.assertAdmitted(meta?.operation ?? 'undeclared', {
      method: meta?.method,
      roles,
    });
    return true;
  }
}
