/**
 * US-58.5 (BP-BLUEPRINT-0762-AC-001): reports keep disposed and missing assets,
 * separate currencies, and make missing rows and source versions explicit.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import ReportsPanel from '../ReportsPanel';
import { ORG, USER, coded, renderWithQuery } from './aftercare-test-utils';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));
vi.mock('@/lib/api/assets', () => ({ fetchAssetCategories: vi.fn().mockResolvedValue([]) }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG, user: { id: USER } }),
}));

const register = {
  cohort: { organizationId: ORG, asOf: '2026-11-01T23:59:59.999Z', total: 3 },
  completeness: { rowsWithMissingFields: 1, sourceVersion: 'assets.custody_version' },
  data: [
    {
      id: 'a1', assetCode: 'LAP-1', assetName: 'Laptop', categoryId: 'c', state: 'ACTIVE',
      condition: 'GOOD', custodyVersion: 2, purchaseCost: { amount: '100.0000', currency: 'KES' }, missing: [],
    },
    {
      id: 'a2', assetCode: 'PRJ-2', assetName: 'Projector', categoryId: 'c', state: 'DISPOSED',
      condition: null, custodyVersion: 5, purchaseCost: { amount: '250.0000', currency: 'USD' }, missing: [],
    },
    {
      id: 'a3', assetCode: 'CAM-3', assetName: 'Camera', categoryId: 'c', state: 'MISSING',
      condition: null, custodyVersion: 3, purchaseCost: null, missing: ['purchase_price', 'purchase_currency'],
    },
  ],
  meta: { limit: 50, hasMore: false, nextCursor: null },
};

const valuation = {
  cohort: { organizationId: ORG, asOf: '2026-11-01T23:59:59.999Z' },
  valuationStatus: 'POLICY_MISSING',
  basis: 'RECORDED_PURCHASE_COST',
  partitions: [
    { currency: 'KES', assetCount: 1, recordedCost: '100.0000' },
    { currency: 'USD', assetCount: 1, recordedCost: '250.0000' },
  ],
  completeness: { currencyMissingCount: 1 },
};

const custody = {
  cohort: { organizationId: ORG, asOf: '2026-11-01T23:59:59.999Z', total: 2 },
  completeness: { rowsWithMissingFields: 1, sourceVersion: 'assets.custody_version', locationSource: 'CURRENT_PROJECTION' },
  data: [
    {
      id: 'd1000000-0000-4000-8000-000000000001', state: 'DISPOSED', location: 'Yard', custodyVersion: 5,
      holderRef: null, holderSource: 'JOURNEY', missing: [],
    },
    {
      id: 'm1000000-0000-4000-8000-000000000002', state: 'MISSING', location: null, custodyVersion: 3,
      holderRef: { type: 'staff', id: 'aaaaaaaa-0000-4000-8000-000000000003' }, holderSource: 'PROJECTION',
      missing: ['location'],
    },
  ],
  meta: { limit: 50, hasMore: false, nextCursor: null },
};

function routeGets(overrides: Record<string, () => Promise<unknown>> = {}) {
  get.mockImplementation((path: string) => {
    if (overrides[path]) return overrides[path]();
    if (path === '/assets/reports/register') return Promise.resolve({ data: register });
    if (path === '/assets/reports/valuation') return Promise.resolve({ data: valuation });
    if (path === '/assets/reports/custody') return Promise.resolve({ data: custody });
    return Promise.reject(new Error(`unexpected ${path}`));
  });
}

const callsTo = (path: string) => get.mock.calls.filter((c) => c[0] === path);

describe('US-58.5 ReportsPanel', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    routeGets();
  });

  it('keeps disposed and missing rows with state chips and never shows disposed as available', async () => {
    renderWithQuery(<ReportsPanel />);
    expect(await screen.findByText('Disposed — not available')).toBeInTheDocument();
    expect(within(screen.getByTestId('register-row-a3')).getByText('Missing')).toBeInTheDocument();
    expect(screen.getByTestId('register-row-a2')).toHaveTextContent('PRJ-2');
    expect(screen.getByTestId('register-row-a3')).toHaveTextContent('Not recorded');
  });

  it('names the rows with missing source values and the source version in the completeness banner', async () => {
    renderWithQuery(<ReportsPanel />);
    const list = await screen.findByRole('list', { name: /rows with missing source values/i });
    expect(list).toHaveTextContent('CAM-3: purchase_price, purchase_currency');
    expect(screen.getByRole('status', { name: /register completeness/i })).toHaveTextContent(
      'assets.custody_version',
    );
  });

  it('shows per-currency subtotals without any cross-currency total, and POLICY_MISSING explicitly', async () => {
    renderWithQuery(<ReportsPanel />);
    expect(await screen.findByTestId('valuation-KES')).toHaveTextContent('100.0000 KES');
    expect(screen.getByTestId('valuation-USD')).toHaveTextContent('250.0000 USD');
    expect(screen.getAllByText('POLICY_MISSING').length).toBeGreaterThan(0);
    expect(screen.queryByText(/350/)).not.toBeInTheDocument();
    expect(screen.queryByText(/grand total|total value/i)).not.toBeInTheDocument();
    expect(screen.getByText(/have no recorded currency/i)).toBeInTheDocument();
  });

  it('sends bounded keyset reads and applies the currency filter to valuation only', async () => {
    renderWithQuery(<ReportsPanel />);
    await screen.findByTestId('valuation-KES');
    fireEvent.change(screen.getByLabelText(/^Currency/i), { target: { value: 'usd' } });
    fireEvent.change(screen.getByLabelText(/^As of/i), { target: { value: '2026-10-31' } });
    await waitFor(() =>
      expect(callsTo('/assets/reports/valuation').slice(-1)[0]?.[1].params).toMatchObject({
        currency: 'USD',
        asOf: '2026-10-31T23:59:59.999Z',
      }),
    );
    for (const [, config] of callsTo('/assets/reports/register')) {
      expect(config.params).not.toHaveProperty('currency');
      expect(config.params.organizationId).toBe(ORG);
      expect(config.params.limit).toBeLessThanOrEqual(100);
    }
    expect(callsTo('/assets/reports/valuation').slice(-1)[0]?.[1].params).not.toHaveProperty('cursor');
  });

  it('shows the denied state for the disabled-operation code only', async () => {
    routeGets({ '/assets/reports/register': () => Promise.reject(coded(404, 'RELEASE.OPERATION.DISABLED')) });
    const first = renderWithQuery(<ReportsPanel />);
    expect(await screen.findByText(/not enabled for this school/i)).toBeInTheDocument();
    expect(screen.queryByText('PRJ-2')).not.toBeInTheDocument();
    first.unmount();

    routeGets({ '/assets/reports/register': () => Promise.reject(coded(404, 'RESOURCE.NOT_FOUND')) });
    renderWithQuery(<ReportsPanel />);
    expect(await screen.findByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(screen.queryByText(/not enabled for this school/i)).not.toBeInTheDocument();
  });

  it('shows a capability denial (AUTH.ROLE.INSUFFICIENT) as access denied', async () => {
    routeGets({ '/assets/reports/register': () => Promise.reject(coded(403, 'AUTH.ROLE.INSUFFICIENT')) });
    renderWithQuery(<ReportsPanel />);
    expect(await screen.findByText(/access denied/i)).toBeInTheDocument();
  });

  it('custody report keeps disposed and missing assets with chips and shows holder references, never identity', async () => {
    renderWithQuery(<ReportsPanel />);
    const disposed = await screen.findByTestId('custody-row-d1000000-0000-4000-8000-000000000001');
    expect(disposed).toHaveTextContent('Disposed — not available');
    const missing = screen.getByTestId('custody-row-m1000000-0000-4000-8000-000000000002');
    expect(missing).toHaveTextContent('Missing');
    expect(missing).toHaveTextContent('Staff ref aaaaaaaa');
    expect(missing).toHaveTextContent('Not recorded');
    expect(screen.getByRole('status', { name: /custody completeness/i })).toHaveTextContent('assets.custody_version');
    for (const [, config] of callsTo('/assets/reports/custody')) {
      expect(config.params).not.toHaveProperty('fields');
      expect(config.params.organizationId).toBe(ORG);
      expect(config.params.limit).toBeLessThanOrEqual(100);
    }
  });

  it('an identity-field denial on the custody report shows access denied and no rows', async () => {
    routeGets({
      '/assets/reports/custody': () => Promise.reject(coded(403, 'ASSET.REPORT.IDENTITY_FIELD_DENIED')),
    });
    renderWithQuery(<ReportsPanel />);
    expect(await screen.findByText(/access denied/i)).toBeInTheDocument();
    expect(screen.queryByTestId(/custody-row-/)).not.toBeInTheDocument();
  });

  it('a custody report failure offers retry', async () => {
    routeGets({ '/assets/reports/custody': () => Promise.reject(coded(500, 'INTERNAL.ERROR')) });
    renderWithQuery(<ReportsPanel />);
    const retry = await screen.findByRole('button', { name: /retry/i });
    routeGets();
    fireEvent.click(retry);
    expect(await screen.findByTestId('custody-row-d1000000-0000-4000-8000-000000000001')).toBeInTheDocument();
  });

  it('shows the stock report as not available in this release and never calls it', async () => {
    renderWithQuery(<ReportsPanel />);
    expect(await screen.findByText(/stock report not available in this release/i)).toBeInTheDocument();
    expect(callsTo('/assets/reports/stock')).toHaveLength(0);
  });
});
