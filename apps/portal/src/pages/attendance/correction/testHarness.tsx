/** Test-only render helper for the attendance pages (router + query client). */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export function renderAt(path: string, pattern: string, element: ReactElement): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={pattern} element={element} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

export const COMMIT_ID = '11111111-1111-4111-8111-111111111111';
export const LEARNER_ID = '22222222-2222-4222-8222-222222222222';

/** An axios-style rejection carrying the platform error envelope. */
export function platformError(code: string, status = 500, message = 'server text that must not be read') {
  return Object.assign(new Error(message), {
    response: { status, data: { success: false, data: null, error: { code, message } } },
  });
}
