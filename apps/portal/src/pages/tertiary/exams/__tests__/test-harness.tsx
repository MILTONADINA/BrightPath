/** Shared render harness for the feature 87 exam screen tests (not a test file). */
import type { ReactElement } from "react";
import { render, type RenderResult } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

export function renderExamScreen(ui: ReactElement, path = "/tertiary/exams"): RenderResult {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

/** An axios-shaped rejection carrying the backend error envelope. */
export function httpError(status: number, code: string, requestId = "req-test-1") {
  return {
    response: {
      status,
      data: { success: false, data: null, error: { code, message: "x" } },
      headers: { "x-request-id": requestId },
    },
  };
}
