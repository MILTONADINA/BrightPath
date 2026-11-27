/**
 * Feature 74 (BPB-PROVIDER-DATA-EXCHANGE) catalogue capabilities.
 *
 * Disclosure authority is an explicit catalogue capability plus a purpose; an
 * ADMIN or PRINCIPAL role rank alone never suffices (INV-AUTHZ-001). Which
 * roles hold these capabilities is OWNER-GRANT-001, still undecided, so the
 * grant table is EMPTY and every check denies. Nothing here self-activates:
 * filling a grant requires the owner decision and its receipt.
 */
import { ForbiddenException } from '@nestjs/common';

export const PROVIDER_DATA_EXCHANGE_CAPABILITIES = {
  RECIPIENT_MANAGE: 'exchange.recipient.manage',
  SUBMISSION_CREATE: 'exchange.submission.create',
  SUBMISSION_READ: 'exchange.submission.read',
  RECEIPT_RECORD: 'exchange.receipt.record',
  IMPORT_CREATE: 'exchange.import.create',
  EXPORT_GENERATE: 'export.generate',
  DIAGNOSTICS_ADMIT: 'diagnostics.profile.admit',
} as const;

export type ProviderDataExchangeCapability =
  (typeof PROVIDER_DATA_EXCHANGE_CAPABILITIES)[keyof typeof PROVIDER_DATA_EXCHANGE_CAPABILITIES];

/**
 * Capability -> roles granted it. Deny-by-default: an absent or empty entry
 * grants nobody. OWNER-GRANT-001 is undecided, so every entry stays empty.
 */
export const PROVIDER_DATA_EXCHANGE_GRANTS: Readonly<
  Record<ProviderDataExchangeCapability, readonly string[]>
> = {
  'exchange.recipient.manage': [],
  'exchange.submission.create': [],
  'exchange.submission.read': [],
  'exchange.receipt.record': [],
  'exchange.import.create': [],
  'export.generate': [],
  'diagnostics.profile.admit': [],
};

/** True only when one of the caller's authorized roles is explicitly granted. */
export function holdsProviderDataExchangeCapability(
  roles: readonly string[],
  capability: ProviderDataExchangeCapability,
  grants: Readonly<
    Record<ProviderDataExchangeCapability, readonly string[]>
  > = PROVIDER_DATA_EXCHANGE_GRANTS,
): boolean {
  const granted = grants[capability] ?? [];
  return roles.some((r) => granted.includes(r));
}

/** Refuses (403, naming only the capability) unless explicitly granted. */
export function assertProviderDataExchangeCapability(
  roles: readonly string[],
  capability: ProviderDataExchangeCapability,
  grants?: Readonly<Record<ProviderDataExchangeCapability, readonly string[]>>,
): void {
  if (!holdsProviderDataExchangeCapability(roles, capability, grants)) {
    throw new ForbiddenException({
      code: 'CAPABILITY_REQUIRED',
      message: `Missing capability ${capability}`,
      details: { capability },
    });
  }
}
