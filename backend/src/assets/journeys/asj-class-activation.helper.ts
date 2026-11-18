import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * FR-011: an asset class is active only when the profile supplied every
 * operating input. Missing evidence blocks the dependent operation; nothing
 * is defaulted. A barcode/RFID scan is an identity hint, never custody.
 */
export const CLASS_ACTIVATION_INPUTS = [
  'device_network',
  'part_lead_time_days',
  'maintenance_lead_time_days',
  'power_environment',
  'scanner_available',
  'local_unit',
  'local_currency',
  'procurement_accounting_ref',
  'specialist_safety_ref',
] as const;

export type ClassActivationInput = (typeof CLASS_ACTIVATION_INPUTS)[number];

export type ClassActivationRow = Partial<
  Record<ClassActivationInput, string | number | boolean | null>
>;

export function missingActivationInputs(row: ClassActivationRow | null): ClassActivationInput[] {
  if (!row) return [...CLASS_ACTIVATION_INPUTS];
  return CLASS_ACTIVATION_INPUTS.filter((name) => {
    const value = row[name];
    if (value === null || value === undefined) return true;
    if (typeof value === 'string') return value.trim().length === 0;
    if (typeof value === 'number') return !Number.isInteger(value) || value < 0;
    return false;
  });
}

/** Operations that depend on an activated class, and their extra needs. */
export type ClassDependentOperation =
  | 'acquisition'
  | 'assignment'
  | 'maintenance'
  | 'disposal'
  | 'scan';

export function assertClassActivatedFor(
  row: ClassActivationRow | null,
  operation: ClassDependentOperation,
): void {
  const missing = missingActivationInputs(row);
  if (missing.length > 0) {
    throw new DomainException(
      ErrorCode.ASSET_CLASS_INPUTS_MISSING,
      'The asset class has not been activated with its operating inputs.',
      { missing },
    );
  }
  // O-58-3: no hardware scanning unless the class declares a scanner.
  if (operation === 'scan' && row?.scanner_available !== true) {
    throw new DomainException(
      ErrorCode.ASSET_CLASS_INPUTS_MISSING,
      'Scanning is not available for this asset class.',
      { missing: ['scanner_available'] },
    );
  }
}

/**
 * A scan observation records an identity hint only. It returns no custody,
 * location or ownership field, so no caller can apply it as a transfer.
 */
export function scanIdentityHint(input: {
  barcode: string;
  scannedAt: Date;
  locationVerified: boolean;
}): { identityHint: string; observedAt: Date; custodyEffect: 'NONE' } {
  return {
    identityHint: input.barcode.trim(),
    observedAt: input.scannedAt,
    custodyEffect: 'NONE',
  };
}
