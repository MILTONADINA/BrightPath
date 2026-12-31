/** Shared fixtures for the single-learner enrolment screen proofs. Only the network boundary is faked. */
import { expect } from 'vitest';
import { fireEvent, render, screen, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { API_OPERATIONS } from '@brightpath/shared/api';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';

export const SCHOOL = '11111111-1111-4111-8111-111111111111';
export const LEARNER = '22222222-2222-4222-8222-222222222222';
export const COHORT = '33333333-3333-4333-8333-333333333333';
export const RECORD = '44444444-4444-4444-8444-444444444444';
export const OPERATION = 'BP-ENROLMENT-CREATE-001';

/** The learner list and class list are separately guarded operations. */
export const LIST_OPERATIONS = ['BP-LEARNER-ONBOARD-BATCH-001', 'BP-ACADEMIC-COHORT-001'];

export const ready = (ids: string[] = [OPERATION, ...LIST_OPERATIONS]): CapabilityProjection => ({
  status: 'ready',
  admitted: new Set(ids),
  fetchedAtMs: Date.now(),
});

export const learnerPage = {
  data: [{ id: LEARNER, first_name: 'Amina', last_name: 'Otieno', admission_number: 'ADM-1' }],
  meta: { total: 1, page: 1, limit: 100, hasMore: false },
};

export const classPage = {
  data: {
    data: [{ id: COHORT, name: 'Grade 7 Blue', level_code: 'G7', version_no: 1, status: 'published' }],
    meta: { limit: 100, hasMore: false, nextCursor: null },
  },
};

export const httpError = (status: number | null, code?: string) =>
  Object.assign(new Error('refused'), status === null ? {} : { response: { status, data: { error: { code } } } });

export function renderWithQueries(ui: ReactElement): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(ui, {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
}

export const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

/** A mutation starts on a later tick: wait for it before asserting that nothing was sent. */
export const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

const published = new Set(Object.values(API_OPERATIONS).map((op) => `${op.method} ${op.path}`));

/** Every request the screen made is an operation of the generated client. */
export function expectOnlyPublishedCalls(http: { get: { mock: { calls: unknown[][] } }; post: { mock: { calls: unknown[][] } } }) {
  const made = [
    ...http.get.mock.calls.map((call) => `GET /api/v1${String(call[0])}`),
    ...http.post.mock.calls.map((call) => `POST /api/v1${String(call[0])}`),
  ];
  expect(made.length).toBeGreaterThan(0);
  expect(made.filter((request) => !published.has(request))).toEqual([]);
}

/** No control on the screen is left without an accessible name. */
export function expectEveryControlNamed(container: HTMLElement) {
  const controls = container.querySelectorAll('input, select, textarea, button');
  expect(controls.length).toBeGreaterThan(0);
  controls.forEach((control) => expect(control).toHaveAccessibleName());
}
