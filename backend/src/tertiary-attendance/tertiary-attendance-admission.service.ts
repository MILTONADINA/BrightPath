import { Inject, Injectable, Logger, SetMetadata } from '@nestjs/common';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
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

/** Every flag and every method approval off. */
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

/**
 * PROVISIONAL (b1231): course attendance is active only in a runtime that is not
 * release-restricted; no release profile lists it. Biometric and the secondary
 * effects stay off, and QR and NFC have no FR-010 approval record.
 */
export class UnrestrictedRuntimeTertiaryAttendanceFlagSource extends DenyAllTertiaryAttendanceFlagSource {
  override flags(): Readonly<TertiaryAttendanceFlags> {
    return Object.freeze({
      ...super.flags(),
      courseAttendance: !isReleaseRestrictedRuntime(process.env),
    });
  }
}

export const TERTIARY_ATTENDANCE_FLAG_SOURCE_PROVIDER = {
  provide: TERTIARY_ATTENDANCE_FLAG_SOURCE,
  useClass: UnrestrictedRuntimeTertiaryAttendanceFlagSource,
};

export interface TertiaryAttendanceAdmissionInput {
  /** Capture method, when the operation is method-gated (FR-010). */
  readonly method?: string;
  /** Capability ids the guard proved for the caller in the target school. */
  readonly roles: readonly string[];
}

@Injectable()
export class TertiaryAttendanceAdmissionService {
  private readonly logger = new Logger(TertiaryAttendanceAdmissionService.name);

  constructor(
    @Inject(TERTIARY_ATTENDANCE_FLAG_SOURCE)
    private readonly source: TertiaryAttendanceFlagSource,
  ) {}

  /** The activation and method locks, before any grant is read. */
  assertEnabled(operation: string, method?: string): void {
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

    if (method !== undefined) {
      const gate = captureMethodGate(
        method,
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
  }

  /** Throws the registered denial; returns only when the operation is admitted. */
  assertAdmitted(
    operation: string,
    input: TertiaryAttendanceAdmissionInput,
  ): void {
    this.assertEnabled(operation, input.method);
    if (!holdsTertiaryAttendanceCapability(input.roles, operation))
      this.denyGrant(operation);
  }

  denyGrant(operation: string): never {
    this.deny(
      operation,
      ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
      'capability.grant',
    );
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
