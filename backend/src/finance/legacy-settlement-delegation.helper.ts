import { createHash } from 'crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { SettlementKind } from '../finance-adjustments/dto/finance-adjustments-settlement.dto';

/**
 * FR-028 R1: legacy payment input -> feature-18 manual settlement fields.
 *
 * The legacy routes accept sixteen payment methods (mpesa, card, stripe, ...)
 * and a receipt/bank reference of up to 255 characters. The ledger admits
 * exactly two settlement kinds — cash and bank — and a 1..64 character
 * reference (BP-FIN-MANUAL-SETTLEMENT-001). Everything else is refused rather
 * than coerced: a provider method carries provider state this fact can never
 * have, and a truncated reference names money that cannot be traced (FR-021).
 */
const SETTLEMENT_METHODS: Readonly<Record<string, SettlementKind>> =
  Object.freeze({
    cash: 'cash',
    bank_transfer: 'bank',
  });

/** The ledger's own reference vocabulary (finance-adjustments-settlement.dto). */
const LEDGER_REFERENCE = /^[A-Za-z0-9][A-Za-z0-9\-/._]*$/;
const LEDGER_REFERENCE_MAX = 64;

/** Cash and bank transfer only; a provider/service method is refused. */
export function settlementKindForMethod(method: string): SettlementKind {
  const kind = SETTLEMENT_METHODS[method.trim().toLowerCase()];
  if (!kind) {
    throw new DomainException(
      ErrorCode.FINANCE_PROVIDER_NOT_ADMITTED,
      'Only cash and bank-transfer money can be recorded as a manual settlement',
    );
  }
  return kind;
}

/** Manual receipt references use one ASCII case across both legacy aliases. */
export function ledgerReference(reference: string | undefined): string {
  const value = reference?.trim() ?? '';
  if (
    value.length === 0 ||
    value.length > LEDGER_REFERENCE_MAX ||
    !LEDGER_REFERENCE.test(value)
  ) {
    throw new DomainException(
      ErrorCode.FINANCE_PROVENANCE_REQUIRED,
      'A 1-64 character alphanumeric receipt or bank reference is required',
    );
  }
  return value.toUpperCase();
}

/**
 * Deterministic intent id for the legacy natural key (tenant, kind, reference).
 *
 * The ledger holds one settlement per intent, and the database holds one per
 * (tenant, kind, reference). Deriving the intent from that same key means a
 * retried legacy POST replays the committed settlement (or is refused with
 * FINANCE.INTENT.REUSED_WITH_DIFFERENT_REQUEST when its body changed) instead
 * of writing a second fact for the same money. The value is a well-formed
 * RFC 4122 version-4 UUID, the shape the ledger DTO and column declare.
 */
export function legacySettlementIntentId(
  tenantId: string,
  kind: SettlementKind,
  reference: string,
): string {
  const digest = createHash('sha256')
    .update(`legacy-settlement|${tenantId}|${kind}|${reference}`)
    .digest();
  const bytes = Buffer.from(digest.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

/**
 * Opaque custody evidence for a legacy receipt: the legacy route template and
 * the reference the money arrived under. The route is part of the provenance
 * because the same reference can be typed on either legacy path.
 */
export function custodyEvidenceRef(route: string, reference: string): string {
  return `legacy:${route}:${reference}`;
}
