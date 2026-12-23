/**
 * US-44.1 - Keep money, goods and service lifecycles separate (portal).
 * Spec: features/feature-44-alumni-contribution-model.md, Gherkin US-44.1
 * (AC BP-BLUEPRINT-0695-AC-001, BP-BLUEPRINT-0698-AC-001) and the portal
 * Vitest bullet: family tabs, no combined "Completed" column, offer form
 * without an amount field, error state distinct from empty, axe checks.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { toHaveNoViolations } from 'jest-axe';
import { runAxe } from '@/tests/setup/axe-helper';
import { ContributionFamilyTabs } from '@/pages/alumni/contributions/ContributionFamilyTabs';
import {
  ALUMNUS_ID,
  LONG_NAME,
  httpError,
  instant,
  lostResponse,
  makeItem,
  renderWithQuery,
} from './contribution-test-utils';

expect.extend(toHaveNoViolations);

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const env = vi.hoisted(() => ({ staff: true, online: true }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ hasAnyRole: (roles: string[]) => env.staff && roles.includes('admin') }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => env.online }));
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumni: () => ({ data: [{ id: ALUMNUS_ID, full_name: LONG_NAME }] }),
}));

const goodsOffer = makeItem({ id: 'aaaaaaaa-0000-4000-8000-000000000001', family: 'in_kind', state: 'OFFERED' });
const serviceOffer = makeItem({ id: 'aaaaaaaa-0000-4000-8000-000000000002', family: 'engagement', state: 'OFFERED' });

function pageFor(family: string) {
  if (family === 'in_kind') return { items: [goodsOffer], next_cursor: null };
  if (family === 'engagement') return { items: [serviceOffer], next_cursor: null };
  return { items: [], next_cursor: null };
}

beforeEach(() => {
  env.staff = true;
  env.online = true;
  api.get.mockReset();
  api.post.mockReset();
  api.get.mockImplementation((_url: string, config?: { params?: { family?: string } }) =>
    Promise.resolve({ data: pageFor(config?.params?.family ?? '') }),
  );
});

async function openTab(name: 'Money' | 'Goods' | 'Service') {
  fireEvent.click(screen.getByRole('tab', { name }));
}

describe('US-44.1 contribution families are separate lifecycles', () => {
  it('shows Money, Goods and Service tabs and no combined Completed column', async () => {
    renderWithQuery(<ContributionFamilyTabs />);
    expect(screen.getByRole('tab', { name: 'Money' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Goods' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Service' })).toBeInTheDocument();
    await openTab('Goods');
    await screen.findByText('Offered');
    const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers).not.toContain('Completed');
    expect(headers.join(' ')).not.toMatch(/amount/i);
  });

  it('requests one family per server page, at most 100 rows', async () => {
    renderWithQuery(<ContributionFamilyTabs />);
    await openTab('Service');
    await screen.findByText('Offered');
    expect(api.get.mock.calls.length).toBeGreaterThan(0);
    for (const call of api.get.mock.calls) {
      expect(call[0]).toBe('/alumni/contributions');
      expect(call[1].params.limit).toBeLessThanOrEqual(100);
      expect(['finance', 'LEGACY_UNVERIFIED', 'in_kind', 'engagement']).toContain(call[1].params.family);
    }
  });

  it('shows an offer as Offered with text and icon, never settled or in custody', async () => {
    renderWithQuery(<ContributionFamilyTabs />);
    await openTab('Goods');
    const chip = (await screen.findByText('Offered')).closest('[data-state]') as HTMLElement;
    expect(chip).toHaveAttribute('data-state', 'OFFERED');
    expect(chip.querySelector('svg')).not.toBeNull();
    expect(screen.queryByText(/Received into custody/)).toBeNull();
    expect(screen.queryByText(/From settlement/)).toBeNull();
  });

  it('keeps the five instants separate and never falls back to the offer time', async () => {
    const accepted = makeItem({
      id: 'aaaaaaaa-0000-4000-8000-000000000003',
      state: 'ACCEPTED',
      instants: {
        offer_at: instant('2026-03-01T10:00:00'),
        receipt_at: null,
        acceptance_at: instant('2026-04-10T09:15:00', 'accept_operation'),
        allocation_at: instant('2026-04-12T08:00:00', 'allocation_operation'),
        service_completed_at: null,
      },
    });
    api.get.mockImplementation((_url: string, config?: { params?: { family?: string } }) =>
      Promise.resolve({ data: config?.params?.family === 'in_kind' ? { items: [accepted], next_cursor: null } : pageFor('') }),
    );
    renderWithQuery(<ContributionFamilyTabs />);
    await openTab('Goods');
    const row = (await screen.findByText('Accepted', { selector: '.MuiChip-label' })).closest('tr') as HTMLElement;
    expect(within(row).getByText('2026-04-10 09:15:00')).toBeInTheDocument();
    expect(within(row).getByText('2026-03-01 10:00:00')).toBeInTheDocument();
    expect(within(row).getByText('2026-04-12 08:00:00')).toBeInTheDocument();
    const completed = row.querySelector('[data-instant="service_completed_at"]') as HTMLElement;
    expect(within(completed).getByText('Not recorded')).toBeInTheDocument();
    expect(within(row).getAllByText(/Africa\/Nairobi@2026a\/gregorian/).length).toBe(3);
  });

  it('renders a loading skeleton, then an error that is never shown as empty', async () => {
    api.get.mockRejectedValue(httpError(500));
    renderWithQuery(<ContributionFamilyTabs />);
    expect(screen.getAllByTestId('contribution-loading').length).toBeGreaterThan(0);
    expect((await screen.findAllByTestId('contribution-error')).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('contribution-empty')).toBeNull();
  });

  it('renders an empty state with a truthful cause', async () => {
    renderWithQuery(<ContributionFamilyTabs />);
    expect(await screen.findByText(/Money counts only after Finance records the settlement/)).toBeInTheDocument();
  });

  it('is denied for non-staff: no read, and every action is absent', () => {
    env.staff = false;
    renderWithQuery(<ContributionFamilyTabs />);
    expect(screen.getByTestId('contribution-denied')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /offer|accept/i })).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('says connection needed offline and saves nothing locally', async () => {
    env.online = false;
    api.get.mockRejectedValue(lostResponse());
    renderWithQuery(<ContributionFamilyTabs />);
    expect((await screen.findAllByTestId('contribution-offline-list')).length).toBeGreaterThan(0);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('offer form has no amount, tax or receipt field and replays the same intent after a lost response', async () => {
    api.post.mockRejectedValueOnce(lostResponse()).mockResolvedValueOnce({ data: { id: 'x', state: 'OFFERED' } });
    renderWithQuery(<ContributionFamilyTabs />);
    await openTab('Service');
    fireEvent.click(await screen.findByRole('button', { name: 'New offer from this alumnus' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText(/amount/i)).toBeNull();
    expect(within(dialog).queryByLabelText(/tax|receipt/i)).toBeNull();
    fireEvent.click(within(dialog).getByLabelText('Service'));
    fireEvent.change(within(dialog).getByLabelText(/Description/), { target: { value: 'Guest lecture' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Record offer' }));
    expect(await within(dialog).findByTestId('contribution-indeterminate')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Record offer' })).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check status' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const [first, second] = api.post.mock.calls;
    expect(second[1]).toEqual(first[1]);
    expect(second[2].headers['Idempotency-Key']).toBe(first[1].intent_id);
    expect(first[1]).not.toHaveProperty('amount');
  });

  it('returns focus to the triggering row action after the dialog closes', async () => {
    renderWithQuery(<ContributionFamilyTabs />);
    await openTab('Goods');
    const trigger = await screen.findByRole('button', { name: 'New offer from this alumnus' });
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it('shows long alumni names without clipping and has no axe violations', async () => {
    const { container } = renderWithQuery(<ContributionFamilyTabs />);
    await openTab('Goods');
    const name = await screen.findByText(LONG_NAME);
    expect(name).toHaveStyle({ overflowWrap: 'anywhere' });
    expect(await runAxe(container)).toHaveNoViolations();
  });
});
