/**
 * Feature 36 FR-017a (AS-FR-017a-1): the person to transfer is chosen from the
 * source school's list, read from the transfer's own route.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StaffTransferForm from './StaffTransferForm';
import type { TopologyNode } from './lifecycle-screen-shared';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));

const node = (id: string, name: string): TopologyNode =>
  ({ id, name, type: 'school', parent_organization_id: 'group-1', archived_at: null }) as TopologyNode;

function choose(label: RegExp, option: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: option }));
}

describe('FR-017a staff transfer person picker', () => {
  beforeEach(() => {
    api.get.mockReset().mockResolvedValue({
      data: { items: [{ id: 'staff-1', profiles: { full_name: 'Amina Teacher' } }] },
    });
    api.post.mockReset().mockResolvedValue({ data: {} });
  });

  it('lists the source school staff and transfers the chosen person', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <StaffTransferForm nodes={[node('school-a', 'Alpha'), node('school-b', 'Beta')]} />
      </QueryClientProvider>,
    );
    choose(/from school/i, 'Alpha');
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith('/organization/staff-transfers/candidates', {
        params: { organizationId: 'school-a', search: undefined },
      }),
    );
    await screen.findByRole('combobox', { name: /staff member/i });
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /staff member/i })).not.toHaveAttribute('aria-disabled', 'true'),
    );
    choose(/staff member/i, 'Amina Teacher');
    choose(/to school/i, 'Beta');
    fireEvent.change(screen.getByRole('textbox', { name: /reason/i }), { target: { value: 'Staffing balance' } });
    fireEvent.click(screen.getByRole('button', { name: /transfer staff member/i }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        '/organization/staff-transfers',
        expect.objectContaining({ staff_id: 'staff-1', source_organization_id: 'school-a' }),
        expect.anything(),
      ),
    );
  });
});
