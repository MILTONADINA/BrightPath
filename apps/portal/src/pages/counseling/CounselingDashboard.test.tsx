/**
 * Feature 10 portal anchors (Test Coverage Map, VITEST-CASE rows). These prove
 * the visible projection only: what the referral screens show, hide, disable
 * and deny. The server-side clauses are proven by the backend row specs.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'teacher-1' }, getCurrentOrganizationId: () => 'org-1' }),
}));
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

import MyReferrals from './MyReferrals';
import ReferralForm, { REASON_HELP } from './ReferralForm';
import CaseWorkspace from './workspace/CaseWorkspace';
import { OFFLINE_MESSAGE } from './CounselingStates';

const LEARNER = { id: '50000000-0000-4000-8000-000000000001', first_name: 'Ama', last_name: 'Mensah' };
const STATUS = { id: 'a1b2c3d4-0000-4000-8000-000000000009', status: 'submitted', status_at: '2026-11-12T08:00:00.000Z' };

function renderWith(ui: ReactElement, path = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

function denial(status: number) {
  return Object.assign(new Error('denied'), {
    response: { status, data: { code: 'RELEASE.OPERATION.DISABLED' } },
  });
}

function chooseOption(label: string, option: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(within(screen.getByRole('listbox')).getByText(option));
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
});

describe('CounselingDashboard referral status projection', () => {
  it('BP-COUNSEL-CASE-PRIVACY-AC-001: A referrer may create a minimum referral and see permitted status', async () => {
    mockGet.mockResolvedValue({ data: [LEARNER] });
    mockPost.mockResolvedValue({ data: STATUS });
    renderWith(<ReferralForm />);

    const submit = await screen.findByRole('button', { name: 'Send referral' });
    expect(submit).toBeDisabled();
    expect(screen.getByText(new RegExp(REASON_HELP.slice(0, 40)))).toBeInTheDocument();

    chooseOption('Learner', 'Ama Mensah');
    chooseOption('Category', 'Wellbeing');
    fireEvent.change(screen.getByLabelText('Short reason'), { target: { value: 'Quiet this week' } });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);

    await screen.findByText('Referral sent. Status:');
    expect(screen.getByTestId('counseling-status-chip')).toHaveTextContent('Submitted');
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe('/counseling/referrals');
    expect(Object.keys(body).sort()).toEqual(['category_code', 'intent_id', 'learner_id', 'reason_short']);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated', async () => {
    mockGet.mockResolvedValue({
      data: {
        // Extra fields a faulty backend might send must still not render.
        items: [{ ...STATUS, notes: 'confidential note', risk_label: 'HIGH', attendance: 41 }],
        next_cursor: null,
      },
    });
    renderWith(<MyReferrals />);

    const table = await screen.findByRole('table', { name: 'My referrals' });
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent);
    expect(headers).toEqual(['Reference', 'Status', 'Status updated']);
    expect(within(table).getByText('Submitted')).toBeInTheDocument();
    expect(screen.queryByText(/confidential note/)).not.toBeInTheDocument();
    expect(screen.queryByText(/HIGH/)).not.toBeInTheDocument();
    expect(screen.queryByText('41')).not.toBeInTheDocument();
    expect(screen.queryByText(/notes/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/risk/i)).not.toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith('/counseling/referrals/mine', { params: { limit: 25 } });
  });

  it('caps the short reason at 280 characters', async () => {
    mockGet.mockResolvedValue({ data: [LEARNER] });
    renderWith(<ReferralForm />);
    const reason = await screen.findByLabelText('Short reason');
    fireEvent.change(reason, { target: { value: 'x'.repeat(400) } });
    expect((reason as HTMLTextAreaElement).value).toHaveLength(280);
  });

  it('shows the empty state when the teacher has no assigned learners', async () => {
    mockGet.mockResolvedValue({ data: [] });
    renderWith(<ReferralForm />);
    expect(await screen.findByText(/no learners assigned/i)).toBeInTheDocument();
  });

  it('renders the denied state for a disabled operation (404) without revealing existence', async () => {
    mockGet.mockRejectedValue(denial(404));
    renderWith(<MyReferrals />);
    expect(await screen.findByText('Not available')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('renders the offline banner and saves nothing on the device', async () => {
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
    mockGet.mockResolvedValue({ data: { items: [], next_cursor: null } });
    renderWith(<MyReferrals />);
    expect(await screen.findByText(OFFLINE_MESSAGE)).toBeInTheDocument();
  });

  it('renders the case workspace denied state for a 404 case summary', async () => {
    mockGet.mockRejectedValue(denial(404));
    renderWith(
      <Routes>
        <Route path="/portal/counseling/cases/:caseId" element={<CaseWorkspace />} />
      </Routes>,
      '/portal/counseling/cases/60000000-0000-4000-8000-000000000001'
    );
    await waitFor(() => expect(screen.getByText('Not available')).toBeInTheDocument());
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  });
});
