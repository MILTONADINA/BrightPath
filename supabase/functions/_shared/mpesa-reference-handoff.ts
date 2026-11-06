type DbError = { message?: string } | null;

export const MPESA_HANDOFF_ALIAS_PROVIDER = "mpesa-reference-handoff";

export interface MpesaReservationIdentity {
  reservationId: string;
  tenantId: string;
  invoiceId: string;
  localReference: string;
}

interface SubscriptionReferenceRow {
  id?: string;
  tenant_id?: string;
  invoice_id?: string | null;
  payment_reference?: string | null;
  status?: string | null;
  amount?: unknown;
  currency?: unknown;
}

interface HandoffAliasRow {
  id?: string;
  provider?: string;
  event_id?: string | null;
  payload?: unknown;
}

interface AliasPayload {
  reservation_id: string;
  tenant_id: string;
  invoice_id: string;
  local_reference: string;
  checkout_request_id: string;
}

export interface MpesaHandoffAliasInsert {
  tenant_id: string;
  provider: typeof MPESA_HANDOFF_ALIAS_PROVIDER;
  event_type: "subscription_reference_handoff";
  event_id: string;
  payload: AliasPayload;
  status: "pending";
}

export class MpesaReferenceHandoffError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MpesaReferenceHandoffError";
  }
}

function errorText(error: DbError): string | null {
  return error?.message ?? null;
}

function exactMappedRow(
  rows: SubscriptionReferenceRow[] | null,
  identity: MpesaReservationIdentity,
  checkoutRequestId: string,
): SubscriptionReferenceRow | null {
  if (rows?.length !== 1) return null;
  const row = rows[0];
  return row.id === identity.reservationId &&
      row.tenant_id === identity.tenantId &&
      row.invoice_id === identity.invoiceId &&
      row.payment_reference === checkoutRequestId
    ? row
    : null;
}

function aliasPayload(value: unknown): AliasPayload | null {
  if (!value || typeof value !== "object") return null;
  const payload = value as Partial<AliasPayload>;
  // Every identity field must be a NON-EMPTY string, the same rule
  // readMpesaReservationHint applies to the URL hint: an empty alias value is
  // not an identity and must not be able to match an empty hint.
  const present = (field: unknown): boolean =>
    typeof field === "string" && field.length > 0;
  return present(payload.reservation_id) &&
      present(payload.tenant_id) &&
      present(payload.invoice_id) &&
      present(payload.local_reference) &&
      present(payload.checkout_request_id)
    ? payload as AliasPayload
    : null;
}

function exactAlias(
  rows: HandoffAliasRow[] | null,
  checkoutRequestId: string,
): MpesaReservationIdentity | null {
  if (rows?.length !== 1) return null;
  const row = rows[0];
  const payload = aliasPayload(row.payload);
  if (
    row.provider !== MPESA_HANDOFF_ALIAS_PROVIDER ||
    row.event_id !== checkoutRequestId ||
    payload?.checkout_request_id !== checkoutRequestId
  ) {
    return null;
  }
  return {
    reservationId: payload.reservation_id,
    tenantId: payload.tenant_id,
    invoiceId: payload.invoice_id,
    localReference: payload.local_reference,
  };
}

function sameIdentity(
  left: MpesaReservationIdentity,
  right: MpesaReservationIdentity,
): boolean {
  return left.reservationId === right.reservationId &&
    left.tenantId === right.tenantId &&
    left.invoiceId === right.invoiceId &&
    left.localReference === right.localReference;
}

function aliasInsert(
  identity: MpesaReservationIdentity,
  checkoutRequestId: string,
): MpesaHandoffAliasInsert {
  return {
    tenant_id: identity.tenantId,
    provider: MPESA_HANDOFF_ALIAS_PROVIDER,
    event_type: "subscription_reference_handoff",
    event_id: checkoutRequestId,
    payload: {
      reservation_id: identity.reservationId,
      tenant_id: identity.tenantId,
      invoice_id: identity.invoiceId,
      local_reference: identity.localReference,
      checkout_request_id: checkoutRequestId,
    },
    status: "pending",
  };
}

/**
 * Persist Daraja's callback identity without losing the caller-generated one.
 * The main row remains canonical. If its compare-and-set cannot be confirmed,
 * a separately keyed alias lets the callback repair that exact row later.
 */
export async function persistMpesaReferenceHandoff(options: {
  identity: MpesaReservationIdentity;
  checkoutRequestId: string;
  updateReservation: () => PromiseLike<{
    data: Array<{ id?: string }> | null;
    error: DbError;
  }>;
  readMappedReservation: () => PromiseLike<{
    data: SubscriptionReferenceRow[] | null;
    error: DbError;
  }>;
  insertAlias: (
    row: MpesaHandoffAliasInsert,
  ) => PromiseLike<{ data: HandoffAliasRow | null; error: DbError }>;
  readAlias: () => PromiseLike<{
    data: HandoffAliasRow[] | null;
    error: DbError;
  }>;
}): Promise<"mapped" | "aliased"> {
  const firstWrite = await options.updateReservation();
  if (
    !firstWrite.error && firstWrite.data?.length === 1 &&
    firstWrite.data[0]?.id === options.identity.reservationId
  ) {
    return "mapped";
  }

  // An update response can be lost after commit. Read the provider identity
  // back before creating a fallback alias.
  const firstRecovery = await options.readMappedReservation();
  if (
    !firstRecovery.error &&
    exactMappedRow(
      firstRecovery.data,
      options.identity,
      options.checkoutRequestId,
    )
  ) {
    return "mapped";
  }

  const alias = aliasInsert(options.identity, options.checkoutRequestId);
  const aliasWrite = await options.insertAlias(alias);
  const insertedAlias = exactAlias(
    aliasWrite.data ? [aliasWrite.data] : null,
    options.checkoutRequestId,
  );
  if (aliasWrite.error || !insertedAlias) {
    // Alias inserts are themselves ambiguous. Recover only the exact
    // provider/event identity and payload emitted by this reservation.
    const aliasRecovery = await options.readAlias();
    const recoveredAlias = !aliasRecovery.error
      ? exactAlias(aliasRecovery.data, options.checkoutRequestId)
      : null;
    if (!recoveredAlias || !sameIdentity(recoveredAlias, options.identity)) {
      throw new MpesaReferenceHandoffError(
        errorText(aliasWrite.error) ?? errorText(aliasRecovery.error) ??
          errorText(firstWrite.error) ?? errorText(firstRecovery.error) ??
          "M-Pesa reference handoff and alias persistence both failed",
      );
    }
  } else if (!sameIdentity(insertedAlias, options.identity)) {
    throw new MpesaReferenceHandoffError(
      "M-Pesa reference alias returned a different reservation",
    );
  }

  // The durable alias now makes a retry safe. Give the canonical row one more
  // compare-and-set chance so provider-status cleanup can use it immediately.
  const retryWrite = await options.updateReservation();
  if (
    !retryWrite.error && retryWrite.data?.length === 1 &&
    retryWrite.data[0]?.id === options.identity.reservationId
  ) {
    return "mapped";
  }
  const retryRecovery = await options.readMappedReservation();
  return !retryRecovery.error &&
      exactMappedRow(
        retryRecovery.data,
        options.identity,
        options.checkoutRequestId,
      )
    ? "mapped"
    : "aliased";
}

/**
 * Repair a failed initiator handoff before webhook idempotency/settlement.
 * The durable alias written at initiation is the only authority; a
 * provider-carried URL hint must agree with it and is never trusted alone.
 */
export async function repairMpesaReferenceForCallback(options: {
  checkoutRequestId: string;
  reservationHint: MpesaReservationIdentity | null;
  /**
   * Called with the exact local reservation row BEFORE the repair write. A
   * false answer (callback amount/currency disagree with the stored row)
   * leaves the row untouched and the call returns "rejected".
   */
  acceptLocalReservation?: (row: SubscriptionReferenceRow) => boolean;
  readAlias: () => PromiseLike<{
    data: HandoffAliasRow[] | null;
    error: DbError;
  }>;
  /** Tenant-scoped by the identity: references are unique only per tenant. */
  readMappedReservation: (
    identity: MpesaReservationIdentity,
  ) => PromiseLike<{
    data: SubscriptionReferenceRow[] | null;
    error: DbError;
  }>;
  /**
   * Read-only check run before the repair write: stored M-Pesa payments of
   * ANY tenant, in either payment table, already holding the callback's
   * reference. Any row means the reference is not free to claim, and the
   * repair write must not happen (a write followed by a refusal would leave
   * the reservation changed for a callback that is then rejected).
   */
  readFeePaymentWithReference: (
    identity: MpesaReservationIdentity,
  ) => PromiseLike<{
    data: Array<{ id?: string }> | null;
    error: DbError;
  }>;
  readLocalReservation: (
    identity: MpesaReservationIdentity,
  ) => PromiseLike<{
    data: SubscriptionReferenceRow[] | null;
    error: DbError;
  }>;
  updateLocalReservation: (
    identity: MpesaReservationIdentity,
  ) => PromiseLike<{
    data: Array<{ id?: string }> | null;
    error: DbError;
  }>;
}): Promise<
  | "not-applicable"
  | "already-mapped"
  | "repaired"
  | "rejected"
  | "reference-conflict"
> {
  const aliasResult = await options.readAlias();
  if (aliasResult.error) {
    throw new MpesaReferenceHandoffError(
      errorText(aliasResult.error) ?? "M-Pesa reference alias read failed",
    );
  }
  const storedIdentity = exactAlias(
    aliasResult.data,
    options.checkoutRequestId,
  );
  if (aliasResult.data?.length && !storedIdentity) {
    throw new MpesaReferenceHandoffError(
      "M-Pesa reference alias did not identify one exact reservation",
    );
  }
  if (
    storedIdentity && options.reservationHint &&
    !sameIdentity(storedIdentity, options.reservationHint)
  ) {
    throw new MpesaReferenceHandoffError(
      "M-Pesa callback hint conflicts with its durable alias",
    );
  }
  const identity = storedIdentity ?? options.reservationHint;
  if (!identity) return "not-applicable";

  const mapped = await options.readMappedReservation(identity);
  if (mapped.error) {
    throw new MpesaReferenceHandoffError(
      errorText(mapped.error) ?? "M-Pesa mapped reservation read failed",
    );
  }
  const exactMapped = exactMappedRow(
    mapped.data,
    identity,
    options.checkoutRequestId,
  );
  if (exactMapped) return "already-mapped";
  if (mapped.data?.length) {
    throw new MpesaReferenceHandoffError(
      "M-Pesa provider reference belongs to a different reservation",
    );
  }

  // The callback URL is attacker-influenced input. A hint may only be
  // confirmed by server-side state (the exact mapped row above, or the alias
  // written at initiation); it never authorizes a repair write by itself. A
  // hint with neither is the callback racing the alias write, or a forged
  // hint: fail retryably so the provider redelivers once the alias exists.
  if (!storedIdentity) {
    throw new MpesaReferenceHandoffError(
      "M-Pesa callback hint has no durable alias to authorize a repair",
    );
  }

  const local = await options.readLocalReservation(identity);
  if (local.error) {
    throw new MpesaReferenceHandoffError(
      errorText(local.error) ?? "M-Pesa local reservation read failed",
    );
  }
  const exactLocal = local.data?.length === 1 &&
      local.data[0]?.id === identity.reservationId &&
      local.data[0]?.tenant_id === identity.tenantId &&
      local.data[0]?.invoice_id === identity.invoiceId &&
      local.data[0]?.payment_reference === identity.localReference &&
      local.data[0]?.status === "pending"
    ? local.data[0]
    : null;
  if (!exactLocal) {
    throw new MpesaReferenceHandoffError(
      "M-Pesa callback could not find its exact local reservation",
    );
  }

  if (
    options.acceptLocalReservation &&
    !options.acceptLocalReservation(exactLocal)
  ) {
    return "rejected";
  }

  const feeClash = await options.readFeePaymentWithReference(identity);
  if (feeClash.error) {
    throw new MpesaReferenceHandoffError(
      errorText(feeClash.error) ?? "M-Pesa fee-payment reference read failed",
    );
  }
  if (feeClash.data?.length) return "reference-conflict";

  const write = await options.updateLocalReservation(identity);
  if (
    !write.error && write.data?.length === 1 &&
    write.data[0]?.id === identity.reservationId
  ) {
    return "repaired";
  }
  const recovery = await options.readMappedReservation(identity);
  if (
    !recovery.error &&
    exactMappedRow(recovery.data, identity, options.checkoutRequestId)
  ) {
    return "repaired";
  }
  throw new MpesaReferenceHandoffError(
    errorText(write.error) ?? errorText(recovery.error) ??
      "M-Pesa callback reference repair was not persisted",
  );
}

export function appendMpesaReservationHint(
  callbackUrl: string,
  identity: MpesaReservationIdentity,
): string {
  const url = new URL(callbackUrl);
  url.searchParams.set("reservation", identity.localReference);
  url.searchParams.set("reservation_id", identity.reservationId);
  url.searchParams.set("reservation_tenant", identity.tenantId);
  url.searchParams.set("reservation_invoice", identity.invoiceId);
  return url.toString();
}

export function readMpesaReservationHint(
  url: URL,
): MpesaReservationIdentity | null {
  const localReference = url.searchParams.get("reservation");
  const reservationId = url.searchParams.get("reservation_id");
  const tenantId = url.searchParams.get("reservation_tenant");
  const invoiceId = url.searchParams.get("reservation_invoice");
  const values = [localReference, reservationId, tenantId, invoiceId];
  if (values.every((value) => value === null)) return null;
  if (
    !localReference?.startsWith("mpesa-reservation:") ||
    !reservationId || !tenantId || !invoiceId
  ) {
    throw new MpesaReferenceHandoffError(
      "M-Pesa callback reservation hint is incomplete",
    );
  }
  return { localReference, reservationId, tenantId, invoiceId };
}
