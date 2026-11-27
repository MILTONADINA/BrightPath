/**
 * INV-TRUTH-027: the effectful results button must never drop a rejected
 * request as an unhandled promise. A failure reaches `onError` (the screen's
 * visible refusal), the button becomes usable again, and the retry reuses the
 * same intent id so the backend replays instead of duplicating.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ResultsIntentButton } from '../ResultsIntentButton';

describe('ResultsIntentButton', () => {
  it('routes a rejected request to onError and re-enables the button', async () => {
    const failure = { kind: 'network', code: null, message: 'offline', requestId: null };
    const run = vi.fn<(intentId: string) => Promise<string>>().mockRejectedValue(failure);
    const onDone = vi.fn();
    const onError = vi.fn();
    render(
      <ResultsIntentButton run={run} onDone={onDone} onError={onError}>
        Publish
      </ResultsIntentButton>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(onError).toHaveBeenCalledWith(failure));
    expect(onDone).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish' })).toBeEnabled());

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(run).toHaveBeenCalledTimes(2));
    expect(run.mock.calls[1][0]).toBe(run.mock.calls[0][0]);
  });

  it('reports success through onDone and mints a new intent afterwards', async () => {
    const run = vi.fn<(intentId: string) => Promise<string>>().mockResolvedValue('ok');
    const onDone = vi.fn();
    const onError = vi.fn();
    render(
      <ResultsIntentButton run={run} onDone={onDone} onError={onError}>
        Publish
      </ResultsIntentButton>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('ok'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(run).toHaveBeenCalledTimes(2));
    expect(run.mock.calls[1][0]).not.toBe(run.mock.calls[0][0]);
    expect(onError).not.toHaveBeenCalled();
  });
});
