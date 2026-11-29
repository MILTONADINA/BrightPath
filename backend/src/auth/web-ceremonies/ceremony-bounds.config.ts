type CeremonyBoundKey =
  | 'invitationExpirySeconds'
  | 'ceremonyIssueLimit'
  | 'ceremonyIssueWindowSeconds'
  | 'recoveryLinkSeconds'
  | 'setupLinkSeconds'
  | 'ceremonyClaimAttempts'
  | 'verificationLimit'
  | 'verificationWindowSeconds';

/**
 * AUTH-CEREMONY-LIFETIMES, deny by default. The owner's outer ceilings of
 * recovery 3600 seconds and 5 claim attempts are not reachable until the
 * database ceilings are raised by migration after staging measurement.
 * These are database CHECK ceilings, not default/product lifetimes; the
 * whole-chain INSERT proof binds all three maxima to the committed schema.
 * Setup must ALSO never outlive the invitation. Verification stays at most
 * 5 failures over at least 15 minutes. No extra issuance/invitation bound.
 */
export const WEB_CEREMONY_BOUNDS: Readonly<
  Partial<
    Record<CeremonyBoundKey, { readonly min?: number; readonly max?: number }>
  >
> = Object.freeze({
  recoveryLinkSeconds: Object.freeze({ max: 30 * 60 }),
  setupLinkSeconds: Object.freeze({ max: 3 * 24 * 60 * 60 }),
  ceremonyClaimAttempts: Object.freeze({ max: 3 }),
  verificationLimit: Object.freeze({ max: 5 }),
  verificationWindowSeconds: Object.freeze({ min: 15 * 60 }),
});
