/** Defaults 22: the naming dialog says when the person lacks the screen's capability. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockList = vi.fn();
vi.mock('./named-permissions/named-permissions-api', () => ({
  fetchNamedPermissions: (...a: unknown[]) => mockList(...a),
}));

import { ApproverCapabilityNote } from './ApproverCapabilityNote';

const view = (family = 'security.entry_procedures') =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ApproverCapabilityNote school="s" family={family} person="p" />
    </QueryClientProvider>
  );
const grant = (over: object) => ({
  person_id: 'p',
  capability: 'security.visitor.record',
  state: 'ACTIVE',
  ...over,
});

beforeEach(() => {
  mockList.mockReset();
});

describe('approver capability note', () => {
  it('warns when the person holds no live grant of the capability', async () => {
    mockList.mockResolvedValue({
      items: [grant({ state: 'WITHDRAWN' }), grant({ person_id: 'other' })],
      next_cursor: null,
    });
    view();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'does not hold security.visitor.record'
    );
  });

  it('reads every page before saying anything, and stays quiet for a holder', async () => {
    mockList
      .mockResolvedValueOnce({ items: [], next_cursor: 'c' })
      .mockResolvedValueOnce({ items: [grant({})], next_cursor: null });
    view();
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('does not call a failed read missing', async () => {
    mockList.mockRejectedValue(new Error('down'));
    view();
    expect(await screen.findByText(/Could not check this person/)).toBeInTheDocument();
    expect(screen.queryByText(/does not hold/)).not.toBeInTheDocument();
  });

  it('asks nothing for a family with no screen capability', () => {
    view('finance.other');
    expect(mockList).not.toHaveBeenCalled();
  });
});
