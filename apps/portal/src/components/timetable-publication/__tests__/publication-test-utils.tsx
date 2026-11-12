/**
 * Shared fixtures for the feature 89 publication row tests. Each test file
 * declares its own vi.mock calls (they are hoisted per file).
 */
import type { ReactElement } from "react";
import { render, type RenderResult } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { TimetableVersionItem } from "@/hooks/useTimetablePublication";

export function renderWithClient(ui: ReactElement): RenderResult & { client: QueryClient } {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return { client, ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>) };
}

/** An axios-shaped error carrying the NestJS error envelope. */
export function httpError(status: number, code: string, details?: Record<string, unknown>) {
  return Object.assign(new Error(`HTTP ${status}`), {
    isAxiosError: true,
    response: {
      status,
      data: {
        success: false,
        data: null,
        error: { code, message: code, ...(details ? { details } : {}) },
      },
    },
  });
}

/** No response at all: the request may or may not have committed. */
export function networkError() {
  return Object.assign(new Error("Network Error"), { isAxiosError: true, code: "ERR_NETWORK" });
}

export const UUID = {
  draft: "11111111-1111-4111-8111-111111111111",
  published: "22222222-2222-4222-8222-222222222222",
  superseded: "33333333-3333-4333-8333-333333333333",
  withdrawn: "44444444-4444-4444-8444-444444444444",
  cohort: "55555555-5555-4555-8555-555555555555",
  offeringA: "66666666-6666-4666-8666-666666666666",
  offeringB: "77777777-7777-4777-8777-777777777777",
  period: "88888888-8888-4888-8888-888888888888",
  reviewer: "99999999-9999-4999-8999-999999999999",
};

export function version(partial: Partial<TimetableVersionItem>): TimetableVersionItem {
  return {
    id: UUID.published,
    version_no: 1,
    name: "Term 1 timetable",
    state: "published",
    published_at: "2026-09-01T06:00:00.000Z",
    withdrawn_at: null,
    supersedes: null,
    base_version: 1,
    pointer_version: null,
    school_timezone: "Africa/Nairobi",
    ...partial,
  };
}

/** The `{ data, meta }` keyset page the deliveries route returns (already unwrapped by the client). */
export function page<T>(rows: T[], nextCursor: string | null = null) {
  return { data: { data: rows, meta: { limit: 25, hasMore: nextCursor !== null, nextCursor } } };
}
