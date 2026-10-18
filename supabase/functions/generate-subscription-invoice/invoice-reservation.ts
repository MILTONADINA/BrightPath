export const INVOICE_RESERVATION_TTL_MS = 24 * 60 * 60 * 1000;
export const INVOICE_RESERVATION_PENDING = {
  __idempotencyPending: true,
} as const;

interface ReservationError {
  code?: string;
  message?: string;
}

export interface InvoiceReservationDeps {
  insert: (key: string) => Promise<{ error: ReservationError | null }>;
  select: (key: string) => Promise<{
    data: {
      response: unknown;
      status_code: number | null;
      expires_at: string | null;
    } | null;
    error: ReservationError | null;
  }>;
  takeoverExpired: (
    key: string,
    cutoffIso: string,
    nextExpiryIso: string,
    legacyNullMarker: boolean,
  ) => Promise<
    { data: Array<{ key: string }> | null; error: ReservationError | null }
  >;
  complete: (
    key: string,
    response: unknown,
    statusCode: number,
  ) => Promise<
    { data: Array<{ key: string }> | null; error: ReservationError | null }
  >;
}

export interface InvoiceReservationReleaseDeps {
  release: (
    key: string,
  ) => Promise<
    { data: Array<{ key: string }> | null; error: ReservationError | null }
  >;
}

export type InvoiceReservationOutcome =
  | { status: "reserved" }
  | { status: "in_flight" }
  | { status: "cached"; response: unknown; statusCode: number };

export function buildInvoiceReservationKey(input: {
  tenantId: string;
  planInstanceId: string;
  periodStart: string;
  periodEnd: string;
}): string {
  return [
    "subscription-invoice",
    input.tenantId,
    input.planInstanceId,
    input.periodStart,
    input.periodEnd,
  ].join(":");
}

export function buildInvoiceReservationRow(
  key: string,
  tenantId: string,
  nowMs = Date.now(),
): Record<string, unknown> {
  return {
    key,
    method: "POST",
    path: "/functions/v1/generate-subscription-invoice",
    tenant_id: tenantId,
    response: INVOICE_RESERVATION_PENDING,
    status_code: 102,
    expires_at: new Date(nowMs + INVOICE_RESERVATION_TTL_MS).toISOString(),
  };
}

function isPendingMarker(response: unknown): boolean {
  return response !== null && typeof response === "object" &&
    (response as Record<string, unknown>).__idempotencyPending === true;
}

/** Claim the logical tenant/plan/period invoice before any dedup read/write. */
export async function reserveInvoiceGeneration(
  deps: Pick<
    InvoiceReservationDeps,
    "insert" | "select" | "takeoverExpired"
  >,
  key: string,
  nowMs = Date.now(),
): Promise<InvoiceReservationOutcome> {
  const inserted = await deps.insert(key);
  if (!inserted.error) return { status: "reserved" };
  if (inserted.error.code !== "23505") {
    throw new Error(
      inserted.error.message ?? "invoice reservation insert failed",
    );
  }

  const existing = await deps.select(key);
  if (existing.error) {
    throw new Error(
      existing.error.message ?? "invoice reservation lookup failed",
    );
  }
  if (!existing.data) {
    throw new Error("invoice reservation disappeared after conflict");
  }
  const legacyNullMarker = existing.data.response == null &&
    existing.data.status_code == null;
  if (isPendingMarker(existing.data.response) || legacyNullMarker) {
    const expiryMs = Date.parse(existing.data.expires_at ?? "");
    if (Number.isFinite(expiryMs) && expiryMs <= nowMs) {
      const cutoffIso = new Date(nowMs).toISOString();
      const nextExpiryIso = new Date(
        nowMs + INVOICE_RESERVATION_TTL_MS,
      ).toISOString();
      const takeover = await deps.takeoverExpired(
        key,
        cutoffIso,
        nextExpiryIso,
        legacyNullMarker,
      );
      if (takeover.error) {
        throw new Error(
          takeover.error.message ?? "invoice reservation takeover failed",
        );
      }
      if (takeover.data && takeover.data.length > 0) {
        return { status: "reserved" };
      }
    }
    return { status: "in_flight" };
  }
  if (existing.data.response !== undefined) {
    return {
      status: "cached",
      response: existing.data.response,
      statusCode: existing.data.status_code ?? 200,
    };
  }
  return { status: "in_flight" };
}

export async function completeInvoiceGeneration(
  deps: Pick<InvoiceReservationDeps, "complete">,
  key: string,
  statusCode: number,
  response: unknown,
): Promise<void> {
  const completed = await deps.complete(key, response, statusCode);
  if (completed.error || !completed.data || completed.data.length === 0) {
    throw new Error(
      completed.error?.message ??
        "invoice reservation completion matched no open reservation",
    );
  }
}

/** Release only an unfinished claim after a handled/exceptional failure. */
export async function releaseInvoiceGeneration(
  deps: InvoiceReservationReleaseDeps,
  key: string,
): Promise<void> {
  const released = await deps.release(key);
  if (released.error || !released.data || released.data.length === 0) {
    throw new Error(
      released.error?.message ??
        "invoice reservation release matched no open reservation",
    );
  }
}
