import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ResearchDecisionsPage from './ResearchDecisionsPage';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));

const row = {
  id: 'decision-1',
  action: 'appoint',
  subject_user_id: 'person-1',
  subject_name: 'Amina Otieno',
  project_id: 'project-1',
  project_title: 'Soil study',
  capability: null,
  valid_from: '2020-01-01T00:00:00.000Z',
  valid_to: '2099-01-01T00:00:00.000Z',
  ended: false,
};
const page = (items: unknown[]) => ({ data: { items, next_cursor: null } });

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ResearchDecisionsPage />
    </QueryClientProvider>
  );

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset().mockResolvedValue({ data: {} });
});

describe('ResearchDecisionsPage (FR-031, FR-032)', () => {
  it('ends a listed appointment without any typed id', async () => {
    api.get.mockImplementation((path: string) =>
      Promise.resolve(page(path.endsWith('/choices') ? [] : [row]))
    );
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'End appointment' }));
    for (const label of [/Reason/, /Evidence reference/, /Evidence provenance/])
      fireEvent.change(screen.getByLabelText(label), { target: { value: 'minute 4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    expect(api.post).toHaveBeenCalledWith(
      '/university/governance/research-decisions/endings',
      expect.objectContaining({
        organization_id: 'school-1',
        subject_user_id: 'person-1',
        project_id: 'project-1',
        supersedes_id: 'decision-1',
        valid_to: row.valid_to,
      })
    );
  });

  it('says a failed read could not load, never that nothing is recorded', async () => {
    api.get.mockRejectedValue({ response: { status: 500 } });
    show();
    expect(await screen.findByText('Could not load.')).toBeTruthy();
    expect(screen.queryByText('Nothing has been recorded yet.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});

describe('the menu entry (FR-032)', () => {
  const HREF = '/university/governance/research-decisions';
  const offered = (ids: string[]) =>
    filterNavigation(
      buildNavigationItems(() => true, 'development'),
      { status: 'ready', admitted: new Set(ids), fetchedAtMs: Date.now() },
      { mode: 'development' }
    ).items.map((item) => item.href);

  it('is shown to a holder of the read grant and to nobody without it', () => {
    expect(offered(['university.research_decision.read'])).toContain(HREF);
    expect(offered(['university.research_policy.read'])).not.toContain(HREF);
  });
});
