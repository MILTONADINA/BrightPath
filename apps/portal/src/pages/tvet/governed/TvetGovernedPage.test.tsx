import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import type { NavItem } from '@/hooks/useRoleNavigation';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import TvetGovernedPage from './TvetGovernedPage';

const state = vi.hoisted(() => ({ admitted: [] as string[], mayReview: [] as unknown[] }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'approver' }, getCurrentOrganizationId: () => 'school' }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: new Set(state.admitted) }),
}));
vi.mock('./PlacementRecordTab', () => ({
  PlacementRecordTab: (props: { mayDraft: boolean; mayReview: boolean }) => (
    <p>{`draft ${props.mayDraft} review ${props.mayReview}`}</p>
  ),
}));

const page = () => render(<QueryClientProvider client={new QueryClient()}><TvetGovernedPage /></QueryClientProvider>);

// The server publishes only the list id, and only to the school's named approver.
it('J085 a named approver, answered the list id alone, reviews and does not draft', () => {
  state.admitted = ['tvet.placement_record_request.list'];
  page();
  expect(screen.getByText('draft false review true')).toBeTruthy();
});

it('J085 without the list id the page shows nothing of the records', () => {
  state.admitted = [];
  page();
  expect(screen.getByText('Placement records are not available.')).toBeTruthy();
});

it('lists the menu entry for the approver list id alone, and for nobody without it', () => {
  const items: NavItem[] = [];
  addBoundScreenNavItems((item) => items.push(item), () => true);
  const menu = (ids: string[]) =>
    filterNavigation(items, { status: 'ready', admitted: new Set(ids), fetchedAtMs: Date.now() }, { mode: 'development' })
      .items.filter((item) => item.href === '/tvet/governed-records');
  expect(menu(['tvet.placement_record_request.list'])).toHaveLength(1);
  expect(menu([])).toEqual([]);
});
