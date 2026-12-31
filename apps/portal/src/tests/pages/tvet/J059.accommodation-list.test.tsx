/** Feature 91 FR-022: the assessment dialog reads approvals and picks the learner from a list. */
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => '70000000-0000-4000-8000-000000000001' }),
}));

import { CompetencyAssessmentDialog } from '@/pages/tvet/CompetencyAssessmentDialog';
import {
  APPROVED_ACCOMMODATION,
  UNIT_VERSION,
} from '@/pages/tvet/competency-attempts/competency-test-fixtures';

const SCHOOL = '70000000-0000-4000-8000-000000000001';
const LEARNER = '11111111-1111-4111-8111-111111111111';
const clients: QueryClient[] = [];
const serve = (accommodations: () => Promise<unknown>) =>
  api.get.mockImplementation((url: string) => {
    if (url === '/students')
      return Promise.resolve({
        data: [
          {
            id: LEARNER,
            organization_id: SCHOOL,
            first_name: 'Test',
            last_name: 'Learner',
            admission_number: 'ADM-1',
          },
        ],
      });
    if (url === '/tvet/accommodations') return accommodations();
    return Promise.resolve({ data: { data: [UNIT_VERSION] } });
  });

async function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(client);
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <CompetencyAssessmentDialog open onOpenChange={vi.fn()} />
      </QueryClientProvider>
    </MemoryRouter>
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole('combobox', { name: 'Learner' }));
  await user.click(await screen.findByRole('option', { name: /Test Learner/ }));
  await user.click(await screen.findByRole('combobox', { name: /Competency unit version/ }));
  await user.keyboard('{ArrowDown}{Enter}');
  return user;
}

beforeEach(() => vi.resetAllMocks());
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
});

describe('J059 accommodation list', () => {
  it('reads the approvals of the picked learner and unit version', async () => {
    serve(() =>
      Promise.resolve({
        data: {
          data: [
            {
              ...APPROVED_ACCOMMODATION,
              student_id: LEARNER,
              unit_version_id: UNIT_VERSION.id,
              accommodation_key: 'oral-alt',
              approval_reference: 'REF-1',
              withdrawn: false,
              supersedes: null,
            },
          ],
          pagination: 'LIVE_KEYSET',
          limit: 100,
          next_cursor: null,
        },
      })
    );
    await open();
    expect(await screen.findByText('oral-alt: approval REF-1')).toBeVisible();
    expect(api.get).toHaveBeenCalledWith('/tvet/accommodations', {
      params: {
        organization_id: SCHOOL,
        student_id: LEARNER,
        unit_version_id: UNIT_VERSION.id,
        limit: 100,
      },
    });
    expect(screen.queryByLabelText('Learner ID')).not.toBeInTheDocument();
  });

  it('a failed read is announced with a retry, never shown as none', async () => {
    serve(() => Promise.reject({ response: { status: 500 } }));
    const user = await open();
    const alert = await screen.findByText(/approved accommodations: could not load\. try again\./i);
    expect(alert).toBeVisible();
    const before = api.get.mock.calls.filter(([u]) => u === '/tvet/accommodations').length;
    await user.click(screen.getByRole('button', { name: 'Retry accommodations' }));
    expect(api.get.mock.calls.filter(([u]) => u === '/tvet/accommodations').length).toBe(before + 1);
  });

  it('a release that does not offer the read says so', async () => {
    serve(() =>
      Promise.reject({ response: { status: 503, data: { code: 'RELEASE.OPERATION.DISABLED' } } })
    );
    await open();
    expect(
      await screen.findByText(/not available in your school's release/i)
    ).toBeVisible();
  });

  it('a refused read shows the refusal', async () => {
    serve(() =>
      Promise.reject({
        response: { status: 403, data: { code: 'COMPETENCY.CAPABILITY_NOT_GRANTED' } },
      })
    );
    await open();
    expect(await screen.findByText(/approved accommodations: /i)).toBeVisible();
    expect(screen.queryByText(/could not load/i)).not.toBeInTheDocument();
  });
});
