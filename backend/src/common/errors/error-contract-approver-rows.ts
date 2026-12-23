/**
 * feature-30 FR-039: the school-named approver refusals that reach a client
 * over a mounted route, bound to their registered class. The emitted code and
 * its message are unchanged.
 */
import { ErrorCode } from './error-codes';

export const APPROVER_LEGACY_ALIASES: Readonly<Record<string, string>> =
  Object.freeze({
    // A generic grant transition refused: withdraw the nomination instead.
    APPROVER_NOMINATION_WITHDRAW_ONLY: ErrorCode.SYNC_CONFLICT,
  });
