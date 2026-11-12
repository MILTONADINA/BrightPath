/**
 * FR-010 (BP-RELEASE-AC-001, SC-006): while the release profile enables no
 * boarding operation, every boarding custody page answers the server's typed
 * release denial with an unavailable state and leaves no enabled mutation
 * control (submit, approve, depart, handover, return, resolve, record welfare).
 *
 * Covers every page in BOARDING_CUSTODY_ROUTES and all three release denial
 * codes: the current blanket 503 RELEASE_AUTHORITY_UNAVAILABLE, the registered
 * 503 RELEASE.AUTHORITY.UNAVAILABLE and the 404 RELEASE.OPERATION.DISABLED
 * (O-53-4, DC-5). The pages are imported directly (not through lazy routes).
 */
import type { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DormitoryCustodyDashboard from '@/pages/boarding/DormitoryCustodyDashboard';
import PlacementPage from '@/pages/boarding/PlacementPage';
import OccupancyPage from '@/pages/boarding/OccupancyPage';
import RollCallPage from '@/pages/boarding/RollCallPage';
import LeaveDecisionPage from '@/pages/boarding/LeaveDecisionPage';
import CustodyTransitionsPage from '@/pages/boarding/CustodyTransitionsPage';
import ReconciliationPage from '@/pages/boarding/ReconciliationPage';
import WelfarePage from '@/pages/boarding/WelfarePage';
import { BOARDING_CUSTODY_ROUTES } from '@/routes/shared.routes.imports';
import { apiError, DORM_ID, LEARNER_A, renderAt, setOnline } from '../custody/custody-test-utils';

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));

const DENIALS: ReadonlyArray<readonly [string, number]> = [
  ['RELEASE_AUTHORITY_UNAVAILABLE', 503],
  ['RELEASE.AUTHORITY.UNAVAILABLE', 503],
  ['RELEASE.OPERATION.DISABLED', 404],
];

/** Labels of every boarding mutation control across the custody pages. */
const MUTATION_LABEL =
  /place learner|record observation|open roll call|submit|approve|reject|decide|decision|depart|hand ?over|return|resolve|record|appeal|correct|save|dispute|authori[sz]/i;

interface PageCase {
  route: string;
  Page: ComponentType;
  url: string;
  /** Steps needed before the page issues its first read (welfare learner id). */
  prepare?: (user: ReturnType<typeof userEvent.setup>) => Promise<void>;
}

const PAGES: PageCase[] = [
  { route: '/boarding/dormitories/:id/dashboard', Page: DormitoryCustodyDashboard, url: `/boarding/dormitories/${DORM_ID}/dashboard` },
  { route: '/boarding/placements', Page: PlacementPage, url: `/boarding/placements?dormitory=${DORM_ID}` },
  { route: '/boarding/occupancy', Page: OccupancyPage, url: `/boarding/occupancy?dormitory=${DORM_ID}` },
  { route: '/boarding/roll-call', Page: RollCallPage, url: `/boarding/roll-call?dormitory=${DORM_ID}` },
  { route: '/boarding/leave', Page: LeaveDecisionPage, url: '/boarding/leave' },
  { route: '/boarding/transitions', Page: CustodyTransitionsPage, url: '/boarding/transitions' },
  { route: '/boarding/reconciliation', Page: ReconciliationPage, url: '/boarding/reconciliation' },
  {
    route: '/boarding/welfare',
    Page: WelfarePage,
    url: '/boarding/welfare',
    prepare: async (user) => {
      await user.type(screen.getByLabelText(/Learner ID/), LEARNER_A);
      await user.click(screen.getByRole('button', { name: 'Open' }));
    },
  },
];

function unavailableStates(): HTMLElement[] {
  return [
    ...screen.queryAllByTestId('custody-unavailable'),
    ...screen.queryAllByTestId('boarding-unavailable'),
  ];
}

function enabledMutationControls(): HTMLElement[] {
  return screen
    .queryAllByRole('button')
    .filter((button) => MUTATION_LABEL.test(button.textContent ?? button.getAttribute('aria-label') ?? ''))
    .filter((button) => !(button as HTMLButtonElement).disabled && button.getAttribute('aria-disabled') !== 'true');
}

beforeEach(() => {
  vi.clearAllMocks();
  setOnline(true);
});

afterEach(() => {
  setOnline(true);
});

describe('FR-010 boarding pages under a release profile that enables no boarding operation', () => {
  it('covers every page registered in BOARDING_CUSTODY_ROUTES', () => {
    expect(PAGES.map((p) => p.route).sort()).toEqual(BOARDING_CUSTODY_ROUTES.map(([path]) => path).sort());
  });

  for (const pageCase of PAGES) {
    for (const [code, status] of DENIALS) {
      it(`${pageCase.route}: ${status} ${code} shows unavailable and no enabled mutation control`, async () => {
        const denial = () => Promise.reject(apiError(code, status));
        api.get.mockImplementation(denial);
        api.post.mockImplementation(denial);
        api.put.mockImplementation(denial);
        api.patch.mockImplementation(denial);
        api.delete.mockImplementation(denial);
        const user = userEvent.setup();
        renderAt(<pageCase.Page />, { path: pageCase.route, url: pageCase.url });
        if (pageCase.prepare) await pageCase.prepare(user);

        await waitFor(() => expect(unavailableStates().length).toBeGreaterThan(0));
        expect(enabledMutationControls()).toEqual([]);
        // The typed code is discriminated, never shown to the user.
        expect(screen.queryByText(new RegExp(code.replace(/\./g, '\\.')))).not.toBeInTheDocument();
        // A denied read never turned into a mutation attempt.
        expect(api.post).not.toHaveBeenCalled();
        expect(api.put).not.toHaveBeenCalled();
        expect(api.patch).not.toHaveBeenCalled();
        expect(api.delete).not.toHaveBeenCalled();
      });
    }
  }
});
