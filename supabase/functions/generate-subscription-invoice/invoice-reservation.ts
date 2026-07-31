export const INVOICE_RESERVATION_TTL_MS = 24 * 60 * 60 * 1000;

interface ReservationError {
  code?: string;
  message?: string;
}

export interface InvoiceReservationDeps {
  insert: (key: string) => Promise<{ error: ReservationError | null }>;
  select: (key: string) => Promise<{
    data: { response: unknown; status_code: number | null } | null;
    error: ReservationError | null;
  }>;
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
    expires_at: new Date(nowMs + INVOICE_RESERVATION_TTL_MS).toISOString(),
  };
}

/** Claim the logical tenant/plan/period invoice before any dedup read/write. */
export async function reserveInvoiceGeneration(
  deps: Pick<InvoiceReservationDeps, "insert" | "select">,
  key: string,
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
  if (
    existing.data.response !== null && existing.data.response !== undefined
  ) {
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
  if (released.error) {
    throw new Error(
      released.error.message ?? "invoice reservation release failed",
    );
  }
}
