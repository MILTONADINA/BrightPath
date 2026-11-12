/**
 * FR-004 export wizard: purpose, verified recipient, minimized columns,
 * irreversibility acknowledgement, generate. Keyboard-complete; Generate is
 * disabled offline and until acknowledged; one intent_id is both the body
 * intent and the Idempotency-Key; snapshot time and completeness are shown.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import { ExportWizard } from './ExportWizard';

const RCP = '80000000-0000-4000-8000-000000000001';
const recipients = { items: [{ id: RCP, display_name: 'Ministry returns desk', channel: 'sftp', purposes: ['statutory_return'],
  verification_state: 'verified', verified_at: '2026-11-01T00:00:00.000Z', expires_at: '2099-01-01T00:00:00.000Z', created_at: '2026-11-01T00:00:00.000Z' }], next_cursor: null };

function renderScreen(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  mockGet.mockReset().mockResolvedValue({ data: recipients });
  mockPost.mockReset();
});

async function walkToConfirm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('combobox', { name: 'Purpose' }));
  await user.keyboard('{Enter}');
  await user.click(screen.getByRole('button', { name: 'Next' }));
  await user.click(screen.getByRole('radio', { name: /Ministry returns desk/ }));
  await user.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByText(/derives the columns from the purpose/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Next' }));
}

describe('FR-004 export wizard', () => {
  it('requires the irreversibility acknowledgement and generates once with a stable intent', async () => {
    mockPost.mockResolvedValue({ data: { id: 's1', dataset: 'students', purpose: 'statutory_return', recipient_id: RCP, columns: ['admission_number'],
      row_count: 1200, is_partial: true, partial_reason: 'row_ceiling', completeness_code: 'EXPORT.RESULT.PARTIAL',
      expires_at: '2026-11-13T00:00:00.000Z', acknowledged_at: '2026-11-12T00:00:00.000Z', created_at: '2026-11-12T00:00:00.000Z' } });
    const user = userEvent.setup();
    renderScreen(<ExportWizard isOnline onGenerated={vi.fn()} />);
    await walkToConfirm(user);
    expect(screen.getByText(/bytes already delivered cannot be recalled/)).toBeInTheDocument();
    const generate = screen.getByRole('button', { name: 'Generate' });
    expect(generate).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /cannot be recalled/ }));
    await user.click(generate);
    expect(mockPost).toHaveBeenCalledTimes(1);
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe('/exchange/export-snapshots');
    expect(body).toMatchObject({ dataset: 'students', purpose: 'statutory_return', recipient_id: RCP, acknowledge_irreversible: true });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/Snapshot time:/)).toBeInTheDocument();
    expect(screen.getByText(/Partial — 1200 rows, row ceiling/)).toBeInTheDocument();
  });

  it('keeps Generate disabled offline and queues nothing', async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { rerender } = render(
      <QueryClientProvider client={client}><ExportWizard isOnline onGenerated={vi.fn()} /></QueryClientProvider>,
    );
    await walkToConfirm(user);
    await user.click(screen.getByRole('checkbox', { name: /cannot be recalled/ }));
    rerender(
      <QueryClientProvider client={client}><ExportWizard isOnline={false} onGenerated={vi.fn()} /></QueryClientProvider>,
    );
    const generate = screen.getByRole('button', { name: 'Generate' });
    expect(generate).toBeDisabled();
    expect(screen.getByText(/Generate is unavailable offline/)).toBeInTheDocument();
    await user.click(generate);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('shows RECIPIENT_NOT_VERIFIED as a plain-language correction', async () => {
    mockPost.mockRejectedValue(Object.assign(new Error('refused'), {
      isAxiosError: true,
      response: { status: 403, data: { error: { code: 'EXCHANGE.RECIPIENT.NOT_VERIFIED', message: 'x' } } },
    }));
    const user = userEvent.setup();
    renderScreen(<ExportWizard isOnline onGenerated={vi.fn()} />);
    await walkToConfirm(user);
    await user.click(screen.getByRole('checkbox', { name: /cannot be recalled/ }));
    await user.click(screen.getByRole('button', { name: 'Generate' }));
    expect(await screen.findByText(/not verified for the purpose you chose/)).toBeInTheDocument();
  });
});
