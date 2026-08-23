// Recognising "this database does not have the function we are calling".
//
// INV-CONTRACT-008: `supabase/migrations/` is a QUEUE, not the production
// schema. An edge function that calls an RPC defined only in a queued migration
// gets PostgREST `PGRST202` ("Could not find the function … in the schema
// cache") or, on a direct connection, PostgreSQL `42883`. supabase-js resolves
// that in `{ error }` and never throws, so the failure arrives on the SAME
// channel as a transient statement timeout or a serialisation failure.
//
// Conflating the two is the defect this module exists to remove. A transient
// error is answered by retrying the provider callback, and the retry eventually
// succeeds. A MISSING SETTLEMENT CONTRACT can never succeed on retry: every
// delivery for every tenant fails identically until an operator applies the
// migration. Left indistinguishable, that outage is invisible — it looks exactly
// like a database having a bad afternoon, in logs that say only "settlement
// failed".
//
// What this module deliberately does NOT do: substitute a client-side
// replacement for the missing function. Each of these RPCs exists precisely
// because the operation must be ONE PostgreSQL transaction (claim the payment,
// credit the invoice, record the allocation). PostgREST offers no way to span
// those writes atomically, so an emulation would re-introduce the exact
// double-credit / lost-credit window the migration was written to close. Money
// the system cannot settle atomically MUST stay unsettled and be retried — never
// acknowledged on a guess.
//
// Callers therefore keep their existing fail-closed control flow (throw, or
// classify as a retryable settlement error) and only gain an unmistakable,
// operator-actionable diagnosis naming the function and the migration to apply.

/** PostgREST/PostgreSQL shape of a resolved supabase-js error. */
export interface DatabaseErrorLike {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
}

/** PostgREST "function not found in schema cache"; PostgreSQL "undefined function". */
const MISSING_FUNCTION_CODES = new Set(["PGRST202", "42883"]);

function errorCode(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const code = (error as DatabaseErrorLike).code;
  return typeof code === "string" ? code : null;
}

function errorMessage(error: unknown): string {
  if (!error || typeof error !== "object") return "";
  const message = (error as DatabaseErrorLike).message;
  return typeof message === "string" ? message : "";
}

/**
 * Does this resolved error mean the named function is absent from the database?
 *
 * Code match is authoritative. The message fallback exists only for a resolved
 * error that carries no code at all, and is deliberately narrow: the text must
 * name the very function we called, so a "does not exist" RAISED INSIDE a
 * deployed function's body can never be mistaken for a missing contract — that
 * one is a genuine, retryable data error.
 */
export function isMissingDatabaseFunctionError(
  error: unknown,
  functionName: string,
): boolean {
  const code = errorCode(error);
  if (code) return MISSING_FUNCTION_CODES.has(code);
  const message = errorMessage(error);
  if (!message.includes(functionName)) return false;
  return /could not find the function/i.test(message) ||
    /function[^\n]*does not exist/i.test(message);
}

/**
 * A settlement contract the deployed database does not have.
 *
 * Extends `Error` on purpose: every existing call site already fails closed on a
 * thrown error or on `{ state: "retryable-error" }`, so adopting this type
 * changes no control flow and cannot silently acknowledge unsettled money. What
 * changes is the message an operator reads.
 */
export class MissingDatabaseContractError extends Error {
  constructor(
    readonly functionName: string,
    readonly migration: string,
    readonly context?: string,
  ) {
    super(
      `database function ${functionName}() is not deployed to this project` +
        (context ? ` (${context})` : "") +
        `: apply supabase/migrations/${migration} — until then this operation ` +
        `cannot be settled atomically and is refused rather than guessed ` +
        `(INV-CONTRACT-008)`,
    );
    this.name = "MissingDatabaseContractError";
  }
}

/**
 * Translate a resolved supabase-js error into a MissingDatabaseContractError,
 * or null when the failure is an ordinary (retryable) database error.
 *
 * `context` must carry only internal identifiers — never an email, phone number
 * or provider payload (INV-SEC-005).
 */
export function missingDatabaseContract(
  error: unknown,
  functionName: string,
  migration: string,
  context?: string,
): MissingDatabaseContractError | null {
  if (!isMissingDatabaseFunctionError(error, functionName)) return null;
  return new MissingDatabaseContractError(functionName, migration, context);
}

/** Migration that defines each settlement RPC the edge functions call. */
export const SETTLEMENT_CONTRACT_MIGRATIONS = {
  settle_mobile_money_fee_payment: "20260731090000_atomic_mobile_money_settlement.sql",
  settle_mobile_money_subscription_payment:
    "20260731090000_atomic_mobile_money_settlement.sql",
  reserve_stripe_subscription_collection:
    "20260814220000_atomic_stripe_subscription_lifecycle.sql",
  reconcile_stripe_subscription_payment:
    "20260814220000_atomic_stripe_subscription_lifecycle.sql",
  apply_stripe_financial_effect:
    "20260814120000_atomic_stripe_financial_lifecycle.sql",
} as const;

export type SettlementContractFunction =
  keyof typeof SETTLEMENT_CONTRACT_MIGRATIONS;

/**
 * Same translation, for the five settlement RPCs whose defining migration is
 * known here, so no call site has to repeat a migration filename.
 */
export function missingSettlementContract(
  error: unknown,
  functionName: SettlementContractFunction,
  context?: string,
): MissingDatabaseContractError | null {
  return missingDatabaseContract(
    error,
    functionName,
    SETTLEMENT_CONTRACT_MIGRATIONS[functionName],
    context,
  );
}
