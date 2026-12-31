/** Feature 91 FR-017: unread histories and accommodations are worded "not available" on screen. */
import { MemoryRouter } from 'react-router-dom';
import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const served = vi.hoisted(() => ({ accommodations: undefined as unknown }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => '70000000-0000-4000-8000-000000000001' }),
}));
vi.mock('@/hooks/useTvet/competencyAttempts', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/useTvet/competencyAttempts')>(
    '@/hooks/useTvet/competencyAttempts'
  );
  return {
    ...actual,
    useCompetencyAccommodations: (org: string | null, student: string, unit: string) => {
      const unread = actual.useCompetencyAccommodations(org, student, unit);
      return served.accommodations ?? unread;
    },
  };
});

import { CompetencyAssessmentDialog } from '@/pages/tvet/CompetencyAssessmentDialog';
import { AttemptHistory } from '@/pages/tvet/competency-attempts/AttemptHistory';
import { AwardDecisionHistory } from '@/pages/tvet/competency-awards/AwardDecisionHistory';
import {
  APPROVED_ACCOMMODATION,
  UNIT_VERSION,
} from '@/pages/tvet/competency-attempts/competency-test-fixtures';

const LEARNER = '11111111-1111-4111-8111-111111111111';
const clients: QueryClient[] = [];
function mount(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(client);
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </MemoryRouter>,
  );
}

async function chooseLearnerAndUnit() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('combobox', { name: 'Learner' }));
  await user.click(await screen.findByRole('option', { name: /Test Learner/ }));
  await user.click(await screen.findByRole('combobox', { name: /Competency unit version/ }));
  await user.keyboard('{ArrowDown}{Enter}');
  return user;
}

beforeEach(() => {
  vi.resetAllMocks();
  served.accommodations = undefined;
  api.get.mockImplementation((url: string) => {
    if (url === '/students')
      return Promise.resolve({
        data: [
          {
            id: LEARNER,
            organization_id: '70000000-0000-4000-8000-000000000001',
            first_name: 'Test',
            last_name: 'Learner',
            admission_number: 'ADM-1',
          },
        ],
      });
    if (url === '/tvet/accommodations') return Promise.reject({ response: { status: 500 } });
    return Promise.resolve({ data: { data: [UNIT_VERSION] } });
  });
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
});

describe('AC1 unread histories are not available, never empty', () => {
  it('AC1 attempt history says not available and claims no empty list', async () => {
    const { container } = mount(
      <AttemptHistory attempts={[]} selectedId={null} onSelect={vi.fn()} partial />
    );
    expect(screen.getByText(/full attempt history is not available/i)).toBeVisible();
    expect(screen.queryByText(/no attempt has been opened/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.queryByText(/could not be loaded/i)).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('AC1 award decision history says not available and claims no empty list', async () => {
    const { container } = mount(<AwardDecisionHistory decisions={[]} isPending={false} partial />);
    expect(screen.getByRole('alert')).toHaveTextContent(/full decision history is not available/i);
    expect(screen.queryByText(/no award decision has been recorded/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.queryByText(/could not be loaded/i)).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('AC1 a history that was read and is empty still says so', () => {
    mount(<AttemptHistory attempts={[]} selectedId={null} onSelect={vi.fn()} partial={false} />);
    expect(screen.getByText(/no attempt has been opened/i)).toBeVisible();
    cleanup();
    mount(<AwardDecisionHistory decisions={[]} isPending={false} partial={false} />);
    expect(screen.getByText(/no award decision has been recorded/i)).toBeVisible();
  });
});

describe('AC2 accommodation notice in the assessment dialog', () => {
  it('AC2 says a failed approval read was not loaded, and closes by keyboard', async () => {
    const close = vi.fn();
    mount(<CompetencyAssessmentDialog open onOpenChange={close} />);
    const user = await chooseLearnerAndUnit();
    expect(
      await screen.findByText(/approved accommodations: could not load\. try again\./i)
    ).toBeVisible();
    expect((await axe(screen.getByRole('dialog'))).violations).toEqual([]);
    screen.getByRole('button', { name: 'Close' }).focus();
    await user.keyboard('{Enter}');
    expect(close).toHaveBeenCalledWith(false);
  });

  it('AC2 shows each served approval with its reference and drops the superseded one', async () => {
    const base = { ...APPROVED_ACCOMMODATION, student_id: LEARNER, unit_version_id: UNIT_VERSION.id };
    served.accommodations = {
      isError: false,
      data: {
        data: [
          { ...base, id: 'a1', accommodation_key: 'oral-alt', approval_reference: 'REF-OLD' },
          {
            ...base,
            id: 'a2',
            accommodation_key: 'oral-alt',
            approval_reference: 'REF-WITHDRAWN',
            withdrawn: true,
            supersedes: 'a1',
          },
          { ...base, id: 'a3', accommodation_key: 'extra-time', approval_reference: 'REF-NEW' },
        ],
      },
    };
    mount(<CompetencyAssessmentDialog open onOpenChange={vi.fn()} />);
    await chooseLearnerAndUnit();
    expect(await screen.findByText('extra-time: approval REF-NEW')).toBeVisible();
    expect(screen.getByText('oral-alt: withdrawn, reference REF-WITHDRAWN')).toBeVisible();
    expect(screen.queryByText(/REF-OLD/)).not.toBeInTheDocument();
    expect(screen.queryByText(/approved accommodations:/i)).not.toBeInTheDocument();
  });
});
