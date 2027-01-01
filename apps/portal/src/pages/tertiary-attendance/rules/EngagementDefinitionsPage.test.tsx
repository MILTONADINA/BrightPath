/** J149 AC3: definitions and school figures for a person with only the naming. */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backend-api-client';
import EngagementDefinitionsPage from './EngagementDefinitionsPage';

vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()),
  isBffSessionMode: () => true,
}));
vi.mock('@/lib/api/auth/web-session', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/auth/web-session')>()),
  currentCsrfToken: () => 'test-token-1',
}));
vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({ organizationId: 'school', personId: 'holder' }),
}));

const published = {
  id: 'model',
  programme_id: null,
  version_no: 1,
  status: 'APPROVED',
  rule: { purpose: 'Course support', interpretation: 'A prompt to talk', minimum_cohort: 5 },
  effective_from: '2027-01-01T00:00:00Z',
  effective_to: null,
  can_publish: false,
};
const group = (key: string, extra: object) => ({
  id: key,
  cohort_key: key,
  cohort_size: 9,
  published: true,
  indicator: { measured: false },
  interpretation: null,
  ...extra,
});

const original = backendApi.defaults.adapter;
let sent: InternalAxiosRequestConfig[];
let figures: object[];

beforeEach(() => {
  sent = [];
  figures = [];
  backendApi.defaults.adapter = async (config) => {
    if (config.method === 'post') sent.push(config);
    const data = config.url?.endsWith('/engagement') ? figures : [published];
    return {
      config,
      status: 200,
      statusText: '',
      headers: { 'content-type': 'application/json' },
      data: { success: true, data: { data, meta: { hasMore: false, nextCursor: null } } },
    };
  };
});
afterEach(() => {
  backendApi.defaults.adapter = original;
});

const open = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EngagementDefinitionsPage />
    </QueryClientProvider>
  );

async function chooseDefinition() {
  await screen.findByText(/Version 1: Published/);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Published definition' }));
  fireEvent.click(within(screen.getByRole('listbox')).getByText('Version 1: Course support'));
}

it('says not measured, never zero, where nothing is stored', async () => {
  open();
  await chooseDefinition();
  expect(
    await screen.findByText('Not measured: nothing is stored for this definition.')
  ).toBeInTheDocument();
});

it('keeps the stored order and shows no number for an unmeasured or withheld group', async () => {
  figures = [
    group('Evening', {}),
    group('Day', { indicator: { measured: true, sessions: 12 } }),
    group('Small', { published: false, indicator: null }),
  ];
  open();
  await chooseDefinition();
  await screen.findByText('12 sessions measured');
  const names = screen.getAllByText(/^(Evening|Day|Small)$/).map((node) => node.textContent);
  expect(names).toEqual(['Evening', 'Day', 'Small']);
  expect(screen.getByText('Not measured')).toBeInTheDocument();
  expect(screen.getByText(/^Not shown/)).toBeInTheDocument();
});

it('drafts a definition with the acting school and one intent id', async () => {
  open();
  fireEvent.change(await screen.findByLabelText('Purpose'), { target: { value: ' Support ' } });
  fireEvent.change(screen.getByLabelText('How to read the figures'), {
    target: { value: 'Talk first' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0].url).toContain('/tertiary/attendance-rules/engagement-drafts');
  expect(JSON.parse(String(sent[0].data))).toEqual({
    organization_id: 'school',
    purpose: 'Support',
    interpretation: 'Talk first',
    minimum_cohort: 5,
    purpose_withdrawn: false,
    bias_evidence_valid: false,
    intent_id: sent[0].headers.get('Idempotency-Key'),
  });
});
