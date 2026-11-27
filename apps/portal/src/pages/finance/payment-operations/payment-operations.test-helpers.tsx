/**
 * Shared fixtures for the feature-75 row tests (US-75.1..US-75.4). Not a test
 * file itself: vitest collects only *.test.ts(x).
 */
import { render, type RenderResult } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { PaymentOperation } from "./payment-operations-api";
import PaymentOperationsPage from "./PaymentOperationsPage";

export const ORG_ID = "11111111-1111-4111-8111-111111111111";
export const OTHER_ORG_ID = "22222222-2222-4222-8222-222222222222";

let sequence = 0;

export function operation(overrides: Partial<PaymentOperation> = {}): PaymentOperation {
  sequence += 1;
  const suffix = String(sequence).padStart(12, "0");
  return {
    id: `aaaaaaaa-aaaa-4aaa-8aaa-${suffix}`,
    intent_id: `bbbbbbbb-bbbb-4bbb-8bbb-${suffix}`,
    operation: "MANDATE",
    organization_id: ORG_ID,
    state: "REQUESTED",
    effect_id: null,
    provider_reference: null,
    amount_minor: "150000",
    currency: "KES",
    created_at: "2026-11-01T08:00:00.000Z",
    updated_at: "2026-11-01T08:00:00.000Z",
    ...overrides,
  };
}

export function okPage(items: PaymentOperation[], nextCursor: string | null = null) {
  return { data: { items, next_cursor: nextCursor } };
}

/** An axios-shaped rejection carrying the canonical error envelope. */
export function apiError(status: number, code: string | null, requestId?: string) {
  return {
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    response: {
      status,
      data: code === null ? {} : { success: false, data: null, error: { code, message: "x" } },
      headers: requestId ? { "x-request-id": requestId } : {},
    },
  };
}

export function renderPage(): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/finance/payment-operations"]}>
        <PaymentOperationsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Button labels the page may render; anything else would be an initiation control. */
export const ALLOWED_BUTTONS = ["Previous page", "Next page"];
