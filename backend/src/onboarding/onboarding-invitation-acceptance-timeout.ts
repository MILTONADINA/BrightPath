/**
 * Interactive-transaction budget for invitation acceptance. The provider
 * password write runs inside this transaction under a 10 s provider timeout
 * (PROVIDER_TIMEOUT_MS in auth/bff-web-session.runtime.ts), so the transaction
 * allows that plus a 5 s margin. Prisma's 5 s default would abort a slow but
 * valid provider call and roll the invitation claim back.
 */
export const INVITATION_ACCEPTANCE_TX_TIMEOUT_MS = 15_000;

export const INVITATION_ACCEPTANCE_TX_OPTIONS = {
  timeout: INVITATION_ACCEPTANCE_TX_TIMEOUT_MS,
};
