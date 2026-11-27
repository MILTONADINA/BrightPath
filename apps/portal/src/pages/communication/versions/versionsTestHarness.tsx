/**
 * Shared render and fixture helpers for the feature 15 version tests. The
 * tests mock "@/lib/api/backendApi" themselves (vi.mock is hoisted per file).
 */
import { render, type RenderResult } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { ReactElement } from "react";

export const ANN_ID = "11111111-1111-4111-8111-111111111111";
export const MSG_ID = "22222222-2222-4222-8222-222222222222";
export const AUTHOR_ID = "33333333-3333-4333-8333-333333333333";
export const UUID_RE = /^[0-9a-f-]{36}$/i;

export function envelope<T>(data: T) {
  return { data: { success: true, data } };
}

export function errorEnvelope(code: string, details?: Record<string, unknown>) {
  return {
    response: {
      status: 409,
      data: { success: false, data: null, error: { code, message: "x", ...(details ? { details } : {}) } },
    },
  };
}

export function announcementVersion(overrides: Record<string, unknown> = {}) {
  return {
    announcement_id: ANN_ID,
    version: 1,
    kind: "PUBLISH",
    title: "Sports day",
    content: "Sports day is on Friday.",
    audience_ref: "all",
    class_id: null,
    effective_at: "2026-11-20T08:00:00.000Z",
    expires_at: null,
    author_id: AUTHOR_ID,
    audience: { estimated: 120, committed: 80, excluded: 5, status: "PARTIAL" },
    replayed: false,
    created_at: "2026-11-12T08:00:00.000Z",
    ...overrides,
  };
}

export function messageVersion(overrides: Record<string, unknown> = {}) {
  return {
    message_id: MSG_ID,
    version: 1,
    kind: "ORIGINAL",
    content: "See you at 9.",
    attachments_retained: 0,
    audience_size: 3,
    editor_id: AUTHOR_ID,
    replayed: false,
    created_at: "2026-11-12T08:00:00.000Z",
    ...overrides,
  };
}

export function renderWithClient(ui: ReactElement): RenderResult {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}
