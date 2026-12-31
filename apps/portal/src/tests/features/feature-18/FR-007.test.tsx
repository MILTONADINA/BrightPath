/**
 * Feature 18 FR-007 (BP-GLOBAL-AC-008, BP-GLOBAL-AC-009): every finance
 * adjustment screen meets WCAG 2.2 AA in each of its states, names every
 * control, works from the keyboard, queues nothing offline and shows money
 * with its currency code and exact minor-unit places.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { toHaveNoViolations } from 'jest-axe';
import { runAxe } from '@/tests/setup/axe-helper';
import * as client from '@/lib/api/financial/finance-adjustments/client';
import RecordSettlementPage from '@/pages/finance/adjustments/RecordSettlementPage';
import CorrectionsPage from '@/pages/finance/adjustments/CorrectionsPage';
import LedgerReportsPage from '@/pages/finance/adjustments/LedgerReportsPage';
import ExportsPage from '@/pages/finance/adjustments/ExportsPage';
import AidDisabledPage from '@/pages/finance/adjustments/AidDisabledPage';
import PaymentPlansDisabledPage from '@/pages/finance/adjustments/PaymentPlansDisabledPage';
import CollectionDisabledPage from '@/pages/finance/adjustments/CollectionDisabledPage';
import { fetchStudentsForStatements } from '@/lib/api/financial/statement-students';
import {
  IDS,
  correction,
  exportRecord,
  failure,
  report,
  settlement,
  statementStudents,
} from './fr-007-fixtures';

import { WithQueries, chooseSource, listedSources } from '@/tests/support/correction-source';

expect.extend(toHaveNoViolations);

vi.mock('@/lib/api/financial/finance-adjustments/client', () => ({
  recordManualSettlement: vi.fn(),
  getSettlement: vi.fn(),
  prepareCorrection: vi.fn(),
  decideCorrection: vi.fn(),
  getLedgerReport: vi.fn(),
  generateExport: vi.fn(),
  getExportSnapshot: vi.fn(),
  revokeExport: vi.fn(),
}));

vi.mock('@/lib/api/financial/statement-students', () => ({
  fetchStudentsForStatements: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => '99999999-9999-4999-8999-999999999999' }),
}));

const api = vi.mocked(client);
const never = <T,>() => new Promise<T>(() => undefined);

function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  });
}

async function expectAccessible(container: HTMLElement) {
  expect(await runAxe(container)).toHaveNoViolations();
  const controls = container.querySelectorAll<HTMLElement>('input, select, textarea, button');
  controls.forEach((el) => {
    if (el.getAttribute('aria-hidden') === 'true' || (el as HTMLInputElement).type === 'hidden') return;
    const labelled =
      ((el as HTMLInputElement).labels?.length ?? 0) > 0 ||
      Boolean(el.getAttribute('aria-label')) ||
      Boolean(el.getAttribute('aria-labelledby')) ||
      (el.tagName === 'BUTTON' && Boolean(el.textContent?.trim()));
    expect(labelled, `${el.tagName}#${el.id} has no accessible name`).toBe(true);
  });
}

async function fillSettlement(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(screen.getByLabelText(/^Method/), 'cash');
  await user.type(screen.getByLabelText(/^Cash receipt number/), 'RCPT-0042');
  await user.type(screen.getByLabelText(/^Date received/), '2026-11-10');
  await user.selectOptions(screen.getByLabelText(/^Currency/), 'KES');
  await user.type(screen.getByLabelText(/^Amount received/), '1500');
  await user.type(screen.getByLabelText(/^Payer name/), 'Amina Otieno');
  await user.selectOptions(await screen.findByLabelText(/^Learner/), IDS.student);
  await user.type(screen.getByLabelText(/^Custody evidence reference/), 'CASHBOOK-12');
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchStudentsForStatements).mockResolvedValue(statementStudents);
  setOnline(true);
});

afterEach(() => setOnline(true));

describe('FR-007 record settlement screen', () => {
  it('entry and validation states are accessible and every control is named', async () => {
    const user = userEvent.setup();
    const { container } = render(<RecordSettlementPage />, { wrapper: MemoryRouter });
    await expectAccessible(container);
    await user.click(screen.getByRole('button', { name: 'Check details' }));
    expect(screen.getByText(/fields need attention/)).toBeInTheDocument();
    await expectAccessible(container);
  });

  it('is keyboard-complete and shows exactly what will be posted with its currency', async () => {
    api.recordManualSettlement.mockResolvedValue({ ok: true, value: settlement });
    const user = userEvent.setup();
    const { container } = render(<RecordSettlementPage />, { wrapper: MemoryRouter });
    await fillSettlement(user);
    await user.keyboard('{Enter}');
    expect(screen.getByText('Check before recording')).toBeInTheDocument();
    expect(screen.getByText('KES 1500.00')).toBeInTheDocument();
    expect(screen.queryByText(/M-Pesa|mobile money|payment successful/i)).toBeNull();
    await expectAccessible(container);
    screen.getByRole('button', { name: 'Record settlement' }).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Settlement recorded')).toBeInTheDocument();
    expect(screen.getAllByText('KES 1500.00').length).toBeGreaterThan(0);
    expect(api.recordManualSettlement).toHaveBeenCalledTimes(1);
    expect(api.recordManualSettlement.mock.calls[0][1]).toMatch(/^[0-9a-f-]{36}$/);
    await expectAccessible(container);
  });

  it('shows the loading state while recording', async () => {
    api.recordManualSettlement.mockReturnValue(never());
    const user = userEvent.setup();
    const { container } = render(<RecordSettlementPage />, { wrapper: MemoryRouter });
    await fillSettlement(user);
    await user.click(screen.getByRole('button', { name: 'Check details' }));
    await user.click(screen.getByRole('button', { name: 'Record settlement' }));
    expect(screen.getByText(/Recording the settlement/)).toBeInTheDocument();
    await expectAccessible(container);
  });

  it.each([
    ['conflict', 'FINANCE.REFERENCE.CONFLICT', 'This reference is already recorded'],
    ['denied', 'FINANCE.CAPABILITY.DENIED', 'Not available to you'],
    ['error', 'CLIENT.UNKNOWN', 'Something went wrong'],
  ] as const)('shows the %s state with its request id', async (kind, code, title) => {
    api.recordManualSettlement.mockResolvedValue({ ok: false, failure: failure(kind, code) });
    const user = userEvent.setup();
    const { container } = render(<RecordSettlementPage />, { wrapper: MemoryRouter });
    await fillSettlement(user);
    await user.click(screen.getByRole('button', { name: 'Check details' }));
    await user.click(screen.getByRole('button', { name: 'Record settlement' }));
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.getByText('Request ID: req-fr007-1')).toBeInTheDocument();
    await expectAccessible(container);
  });

  it('retries an unknown result under the same intent id', async () => {
    api.recordManualSettlement
      .mockResolvedValueOnce({ ok: false, failure: failure('indeterminate', 'CLIENT.NO_RESPONSE', null) })
      .mockResolvedValueOnce({ ok: true, value: settlement });
    const user = userEvent.setup();
    render(<RecordSettlementPage />, { wrapper: MemoryRouter });
    await fillSettlement(user);
    await user.click(screen.getByRole('button', { name: 'Check details' }));
    await user.click(screen.getByRole('button', { name: 'Record settlement' }));
    await user.click(await screen.findByRole('button', { name: 'Try again with the same details' }));
    await screen.findByText('Settlement recorded');
    const [first, second] = api.recordManualSettlement.mock.calls;
    expect(second[1]).toBe(first[1]);
  });

  it('offline: shows the banner, sends nothing and stores nothing', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const user = userEvent.setup();
    const { container } = render(<RecordSettlementPage />, { wrapper: MemoryRouter });
    await fillSettlement(user);
    await user.click(screen.getByRole('button', { name: 'Check details' }));
    setOnline(false);
    expect(screen.getByText(/Nothing on this page is saved or queued/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record settlement' })).toBeDisabled();
    expect(api.recordManualSettlement).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    await expectAccessible(container);
    setItem.mockRestore();
  });
});

describe('FR-007 corrections screen', () => {
  beforeEach(() => {
    api.getLedgerReport.mockResolvedValue({ ok: true, value: listedSources() });
  });

  async function prepare(user: ReturnType<typeof userEvent.setup>) {
    api.getSettlement.mockResolvedValue({ ok: true, value: settlement });
    await chooseSource();
    await user.click(screen.getByRole('button', { name: 'Load source' }));
    await screen.findByText('Step 2: Prepare the correction');
    await user.selectOptions(screen.getByLabelText(/^Kind of correction/), 'refund');
    await user.type(screen.getByLabelText(/^Amount \(KES\)/), '200');
    await user.type(screen.getByLabelText(/^Base version/), '0');
    await user.type(screen.getByLabelText(/^Reason/), 'Overpaid term fee');
    await user.type(screen.getByLabelText(/^Evidence reference/), 'FORM-7');
    await user.click(screen.getByRole('button', { name: 'Send for approval' }));
  }

  it('pending approval then approved, with linked entries in currency', async () => {
    api.prepareCorrection.mockResolvedValue({ ok: true, value: correction('pending_approval') });
    api.decideCorrection.mockResolvedValue({ ok: true, value: correction('approved') });
    const user = userEvent.setup();
    const { container } = render(<WithQueries><CorrectionsPage /></WithQueries>);
    await expectAccessible(container);
    await prepare(user);
    expect(await screen.findByText('Status: Waiting for approval')).toBeInTheDocument();
    expect(screen.getByText('KES 200.00')).toBeInTheDocument();
    await expectAccessible(container);
    await user.click(screen.getByLabelText('Approve'));
    await user.click(screen.getByRole('button', { name: 'Submit decision' }));
    expect(await screen.findByText('Status: Approved')).toBeInTheDocument();
    expect(screen.getByText('KES -200.00')).toBeInTheDocument();
    await expectAccessible(container);
  });

  it.each([
    ['FINANCE.HEADROOM.EXCEEDED', 'Status: Refused: not enough remaining value'],
    ['FINANCE.BASE.STALE', 'Status: Conflict'],
  ])('shows %s as its own state', async (code, label) => {
    api.prepareCorrection.mockResolvedValue({ ok: false, failure: failure('conflict', code) });
    const user = userEvent.setup();
    const { container } = render(<WithQueries><CorrectionsPage /></WithQueries>);
    await prepare(user);
    expect(await screen.findByText(label)).toBeInTheDocument();
    expect(screen.getByText('Request ID: req-fr007-1')).toBeInTheDocument();
    await expectAccessible(container);
  });
});

describe('FR-007 ledger report screen', () => {
  it('loading state', async () => {
    api.getLedgerReport.mockReturnValue(never());
    const { container } = render(<LedgerReportsPage />);
    expect(screen.getByText('Loading the report.')).toBeInTheDocument();
    await expectAccessible(container);
  });

  it('empty state', async () => {
    api.getLedgerReport.mockResolvedValue({
      ok: true,
      value: report({ settlement_count: 0, currency_groups: [], rows: [], next_cursor: null }),
    });
    const { container } = render(<LedgerReportsPage />);
    expect(await screen.findByText(/No settlements were recorded/)).toBeInTheDocument();
    await expectAccessible(container);
  });

  it('partial page: currencies apart, uncertain amounts apart, never silent', async () => {
    api.getLedgerReport.mockResolvedValue({ ok: true, value: report() });
    const { container } = render(<LedgerReportsPage />);
    expect(await screen.findByText('Currency: KES')).toBeInTheDocument();
    expect(screen.getByText('Currency: UGX')).toBeInTheDocument();
    expect(screen.getAllByText('UGX 5000')).toHaveLength(2);
    expect(screen.getAllByText('KES 1500.00').length).toBeGreaterThan(0);
    expect(screen.getByText(/The list below is page 1/)).toBeInTheDocument();
    expect(screen.getAllByText('Not tracked yet').length).toBeGreaterThan(0);
    await expectAccessible(container);
  });

  it('incomplete and stale states are announced', async () => {
    api.getLedgerReport
      .mockResolvedValueOnce({ ok: true, value: report({ completeness: 'PARTIAL' }) })
      .mockResolvedValueOnce({ ok: false, failure: failure('error', 'CLIENT.UNKNOWN') });
    const user = userEvent.setup();
    const { container } = render(<LedgerReportsPage />);
    expect(await screen.findByText(/This report is not complete/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show report' }));
    expect(await screen.findByText('This report may be out of date')).toBeInTheDocument();
    await expectAccessible(container);
  });

  it('denied state hides every figure', async () => {
    api.getLedgerReport.mockResolvedValue({ ok: false, failure: failure('denied', 'RELEASE.OPERATION.DISABLED') });
    const { container } = render(<LedgerReportsPage />);
    expect(await screen.findByText('Not available to you')).toBeInTheDocument();
    expect(screen.queryByText(/Currency:/)).toBeNull();
    await expectAccessible(container);
  });
});

describe('FR-007 exports screen', () => {
  async function generate(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText(/^As of/), '2026-11-12T00:00:00Z');
    await user.type(screen.getByLabelText(/^Purpose/), 'Board audit');
    await user.click(screen.getByLabelText(/cannot be recalled/));
    await user.click(screen.getByRole('button', { name: 'Generate export' }));
  }

  it('generating state', async () => {
    api.generateExport.mockReturnValue(never());
    const user = userEvent.setup();
    const { container } = render(<ExportsPage />);
    await expectAccessible(container);
    await generate(user);
    expect(screen.getByText('Generating the export.')).toBeInTheDocument();
    await expectAccessible(container);
  });

  it('ready, then revoked after confirmation', async () => {
    api.generateExport.mockResolvedValue({ ok: true, value: exportRecord('ready', '2999-01-01T00:00:00.000Z') });
    api.revokeExport.mockResolvedValue({ ok: true, value: exportRecord('revoked', '2999-01-01T00:00:00.000Z') });
    const user = userEvent.setup();
    const { container } = render(<ExportsPage />);
    await generate(user);
    expect(await screen.findByText('Status: Ready to download')).toBeInTheDocument();
    await expectAccessible(container);
    await user.click(screen.getByRole('button', { name: 'Revoke export' }));
    await user.click(await screen.findByRole('button', { name: 'Revoke' }));
    await waitFor(() => expect(screen.getByText('Status: Revoked')).toBeInTheDocument());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: /Download snapshot/ })).toBeDisabled();
    await expectAccessible(container);
  });

  it('expired state disables download', async () => {
    api.generateExport.mockResolvedValue({ ok: true, value: exportRecord('ready', '2000-01-01T00:00:00.000Z') });
    const user = userEvent.setup();
    const { container } = render(<ExportsPage />);
    await generate(user);
    expect(await screen.findByText('Status: Download time has passed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download snapshot/ })).toBeDisabled();
    await expectAccessible(container);
  });

  it('offline: nothing is generated or stored', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const user = userEvent.setup();
    render(<ExportsPage />);
    await user.type(screen.getByLabelText(/^As of/), '2026-11-12T00:00:00Z');
    await user.type(screen.getByLabelText(/^Purpose/), 'Board audit');
    await user.click(screen.getByLabelText(/cannot be recalled/));
    setOnline(false);
    expect(screen.getByRole('button', { name: 'Generate export' })).toBeDisabled();
    expect(api.generateExport).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });
});

describe('FR-007 disabled aid, plan and collection screens', () => {
  it.each([
    ['aid', AidDisabledPage],
    ['plans', PaymentPlansDisabledPage],
    ['collection', CollectionDisabledPage],
  ] as const)('%s is read-only, accessible and offers no action', async (_name, Page) => {
    const { container } = render(<Page />);
    expect(screen.getByText('Not enabled for your school')).toBeInTheDocument();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(container.querySelectorAll('input, select, textarea')).toHaveLength(0);
    await expectAccessible(container);
  });
});
