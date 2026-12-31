/** INV-AUTHZ-555: the portal shows the school's own standing from GET /practice/school-standing. */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get } }));
vi.mock('@/components/tenancy-lifecycle/TenantRestrictedBanner', () => ({ TenantRestrictedBanner: () => null }));
vi.mock('@/components/pwa/PWAInstallPrompt', () => ({ PWAInstallPrompt: () => null }));
vi.mock('@/components/mobile/BottomNav', () => ({ BottomNav: () => null }));
vi.mock('@/components/common/HelpReportFAB', () => ({ HelpReportFAB: () => null }));
vi.mock('@/components/layout/AppSidebar', () => ({ AppSidebar: () => null }));
vi.mock('@/components/layout/AppHeader', () => ({ AppHeader: () => null }));

import { RoleBasedLayout } from '@/components/layout/RoleBasedLayout';

const standing = (over: object) => ({
  data: { state: 'trial', daysLeft: 12, trialEndsAt: '2027-01-21T12:00:00.000Z', mayWrite: true, ...over },
});
const refusal = (status: number, code: string) =>
  Object.assign(new Error(code), { response: { status, data: { error: { code } } } });

const show = () => render(
  <MemoryRouter initialEntries={['/page']}>
    <Routes>
      <Route element={<RoleBasedLayout />}>
        <Route path="/page" element={<h1>The page</h1>} />
      </Route>
    </Routes>
  </MemoryRouter>,
);
const region = () => screen.queryByRole('region', { name: 'School subscription standing' });
const settled = async () => {
  await vi.waitFor(() => expect(state.get).toHaveBeenCalledWith('/practice/school-standing'));
  await new Promise((done) => setTimeout(done, 20));
};

beforeEach(() => { state.get.mockReset(); });

describe('school standing banner on the routed layout', () => {
  it('shows the days left and end date of a trial', async () => {
    state.get.mockResolvedValue(standing({}));
    show();
    expect(await screen.findByText('Free trial: 12 days left. It ends on 2027-01-21.')).toBeInTheDocument();
  });

  it.each([
    ['read_only', 'Read-only: you can view and export your data, but not change it. Nothing is deleted for non-payment.'],
    ['restricted', 'School access is restricted.'],
    ['grace', 'Renewal is overdue. Full access continues during the grace period.'],
  ])('says what %s means', async (mode, copy) => {
    state.get.mockResolvedValue(standing({ state: mode, daysLeft: 0, mayWrite: mode === 'grace' }));
    show();
    expect(await screen.findByText(copy)).toBeInTheDocument();
  });

  it('shows nothing for a paid school', async () => {
    state.get.mockResolvedValue(standing({ state: 'paid', daysLeft: 0 }));
    show();
    await settled();
    expect(region()).not.toBeInTheDocument();
  });

  // school-standing.controller.ts: the two 404s that mean there is no standing here.
  it.each(['RELEASE.OPERATION.DISABLED', 'SCHOOL_STANDING_UNAVAILABLE'])('shows nothing on %s', async (code) => {
    state.get.mockImplementation(async () => { throw refusal(404, code); });
    show();
    await settled();
    expect(region()).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('never shows a failed read as no standing, and retries', async () => {
    state.get.mockRejectedValueOnce(refusal(500, 'INTERNAL_SERVER_ERROR')).mockResolvedValue(standing({}));
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Free trial: 12 days left. It ends on 2027-01-21.')).toBeInTheDocument();
  });
});
