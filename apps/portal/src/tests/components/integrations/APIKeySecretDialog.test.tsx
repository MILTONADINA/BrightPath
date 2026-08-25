import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { APIKeySecretDialog } from '@/components/integrations/APIKeySecretDialog';

const issued = {
  key: { id: 'key-1' },
  secret: 'bp_one_time_secret',
  enforcement: {
    authenticates_requests: false,
    scopes_enforced: false,
    rate_limit_enforced: false,
    expiry_enforced: false,
    notes: ['No endpoint accepts API-key authentication yet.'],
  },
} as never;

describe('APIKeySecretDialog', () => {
  it('shows the one-time secret and enforcement warning, and requires a copy before close', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const onClose = vi.fn();
    render(<APIKeySecretDialog issued={issued} onClose={onClose} />);

    expect(screen.getByDisplayValue('bp_one_time_secret')).toBeInTheDocument();
    expect(
      screen.getByText(/not accepted for API authentication yet/i),
    ).toBeInTheDocument();
    const close = screen.getByRole('button', { name: /i saved it/i });
    expect(close).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /copy secret/i }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(issued.secret));
    expect(close).toBeEnabled();
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
