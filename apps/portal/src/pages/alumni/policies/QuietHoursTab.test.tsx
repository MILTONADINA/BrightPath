/**
 * J173: no capability id covers preparing quiet hours. Only a school-named
 * approver drafts, which `GET /me/capabilities` does not say, so the draft
 * action is offered to whoever reaches the screen and the server decides.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import AlumniPoliciesPage from './AlumniPoliciesPage';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: new Set<string>() }),
}));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: { data: [], nextCursor: null } }),
    post: vi.fn(),
  },
}));

describe('J173 quiet hours draft action', () => {
  it('offers drafting with no capability answer for it', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AlumniPoliciesPage />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Quiet hours' }));
    await userEvent.click(screen.getByRole('button', { name: 'Draft a version' }));
    expect(screen.getByRole('dialog', { name: 'Draft quiet hours' })).toBeInTheDocument();
  });
});
