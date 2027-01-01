import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import ResearchPoliciesPage from './ResearchPoliciesPage';

const school = vi.hoisted(() => ({ id: 'school-a' }));
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => school.id }),
}));

it('drops the chosen programme when the school changes', async () => {
  api.get.mockImplementation(
    async (url: string, options: { params: { organization_id: string } }) => {
      if (url.endsWith('/programmes'))
        return {
          data: {
            items: [
              {
                id: `p-${options.params.organization_id}`,
                name: `Of ${options.params.organization_id}`,
                code: 'C',
              },
            ],
            next_cursor: null,
          },
        };
      if (url.endsWith('/current')) return { data: { id: 'now', version: 1 } };
      return {
        data: {
          head_id: null,
          scheduled: null,
          items: [],
          history: [
            {
              id: 'h',
              version: 2,
              action: 'withdraw',
              valid_from: '2030-01-01T00:00:00Z',
              valid_to: null,
              reason: 'council minute',
            },
          ],
          next_before_revision: null,
        },
      };
    }
  );
  const client = new QueryClient();
  const page = () => (
    <QueryClientProvider client={client}>
      <ResearchPoliciesPage />
    </QueryClientProvider>
  );
  const view = render(page());
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: /programme/i }));
  fireEvent.click(await screen.findByRole('option', { name: 'Of school-a (C)' }));
  expect(await screen.findByText(/Version 2 withdrawn/)).toBeVisible();
  api.get.mockClear();
  school.id = 'school-b';
  view.rerender(page());
  await screen.findByRole('combobox', { name: /programme/i });
  const asked = api.get.mock.calls.map((call) => call[1].params);
  expect(asked.filter((p) => p.programme_id === 'p-school-a')).toEqual([]);
  expect(screen.queryByText(/Version 2 withdrawn/)).toBeNull();
});
