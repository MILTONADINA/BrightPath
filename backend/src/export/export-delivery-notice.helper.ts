/**
 * Feature 52 (BPB-API-COHORT-EXPORT) FR-016, pure and non-activating. Digital
 * delivery carries only a minimum notice and one exact, purpose-bound
 * retrieval capability; a physical issue keeps a custody receipt. Nothing here
 * is wired to a route: release 1 has no exports (OWNER-EXPORT-001 Option A).
 */

/** Provisional planning ceiling for one direct capability (LB-33); profile configuration replaces it. */
export const DIRECT_CAPABILITY_MAX_TTL_SECONDS = 3600;

export interface DeliveryNoticeInput {
  purpose: string;
  recipientId: string;
  recipientConfirmed: boolean;
  capabilityId: string;
  issuedAt: Date;
  expiresAt: Date;
  /** The registered notice text; the retrieval service passes MINIMUM_NOTICE_TEXT. */
  minimumNotice: string;
}

/** Allowlisted fields only: no artifact digest, filename, filter, path or contact detail. */
export interface DeliveryNotice {
  minimumNotice: string;
  capability: {
    id: string;
    purpose: string;
    recipientId: string;
    expiresAt: string;
    singlePurpose: true;
  };
  acceptedExpiryStatement: string;
}

export const MINIMUM_NOTICE_TEXT =
  'A document is ready for you to retrieve from BrightPath.';

/**
 * Builds the digital notice. Refuses an unconfirmed recipient and any capability
 * whose lifetime exceeds the ceiling or is not in the future, so no notice can
 * carry a standing or unbounded grant.
 */
export function buildDeliveryNotice(
  input: DeliveryNoticeInput,
): DeliveryNotice {
  if (!input.recipientConfirmed) {
    throw new Error('Delivery requires a confirmed recipient');
  }
  const ttlSeconds =
    (input.expiresAt.getTime() - input.issuedAt.getTime()) / 1000;
  if (ttlSeconds <= 0 || ttlSeconds > DIRECT_CAPABILITY_MAX_TTL_SECONDS) {
    throw new Error('Capability lifetime is outside the accepted bound');
  }
  const expiresAt = input.expiresAt.toISOString();
  return {
    minimumNotice: input.minimumNotice,
    capability: {
      id: input.capabilityId,
      purpose: input.purpose,
      recipientId: input.recipientId,
      expiresAt,
      singlePurpose: true,
    },
    acceptedExpiryStatement: `This link works only until ${expiresAt}. Access can be removed for new links, but a link already used cannot be recalled.`,
  };
}

export interface PhysicalIssueInput {
  enabled: boolean;
  recipientId: string;
  recipientConfirmed: boolean;
  issuedBy: string;
  issuedAt: Date;
}

export interface PhysicalIssueReceipt {
  recipientId: string;
  issuedBy: string;
  issuedAt: string;
  custody: 'HANDED_OVER';
}

/** FR-016: a physical issue, when enabled, retains the recipient and custody receipt. */
export function buildPhysicalIssueReceipt(
  input: PhysicalIssueInput,
): PhysicalIssueReceipt {
  if (!input.enabled) {
    throw new Error('Physical issue is not enabled in this profile');
  }
  if (!input.recipientConfirmed || !input.issuedBy) {
    throw new Error(
      'Physical issue requires a confirmed recipient and an issuer',
    );
  }
  return {
    recipientId: input.recipientId,
    issuedBy: input.issuedBy,
    issuedAt: input.issuedAt.toISOString(),
    custody: 'HANDED_OVER',
  };
}
