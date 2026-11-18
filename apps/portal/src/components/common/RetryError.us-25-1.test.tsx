/**
 * Feature 25 row US-25.1 (BP-ERROR-CONTRACT-001) - the portal query error
 * state (RetryError) mounts ErrorEnvelopeAlert for a decoded envelope, so the
 * typed safe action and the support reference reach the screen, while the
 * legacy string usage keeps working unchanged.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { RetryError } from './RetryError';
import { ApiError, wrapError } from '@/lib/errors/ApiError';
import { ENVELOPE_TRANSITION_COPY } from '@/lib/errors/error-envelope-mapping';

function envelope(code: string, transition: string) {
  return {
    success: false,
    data: null,
    error: {
      code,
      message: 'Internal: prisma.students failed for 6f1c2d3e',
      message_key: 'error.x',
      correlation_id: 'corr-87654321',
      envelope_version: 1,
      retryable: transition === 'retry_later',
      retryability: transition === 'retry_later' ? 'with_backoff' : 'never',
      reconciliation: 'none',
      client_transition: transition,
      details: {},
    },
    meta: { timestamp: '2026-11-12T00:00:00.000Z', path: '/api/v1/students', method: 'GET' },
  };
}

function axiosFailure(status: number, data: unknown, contentType = 'application/json') {
  return Object.assign(new Error('Request failed with status code ' + status), {
    isAxiosError: true,
    code: 'ERR_BAD_RESPONSE',
    config: { method: 'get' },
    response: { status, headers: { 'content-type': contentType }, data },
  });
}

describe('US-25.1 RetryError mounts ErrorEnvelopeAlert', () => {
  it('US-25.1: legacy string error still renders the message and Retry', () => {
    const onRetry = vi.fn();
    render(<RetryError error="Something went wrong" onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('US-25.1: an ApiError with a retry_later envelope shows the typed action and reference', () => {
    const failure = wrapError(axiosFailure(503, envelope('SERVICE.UNAVAILABLE', 'retry_later')), 'loading students');
    expect(failure).toBeInstanceOf(ApiError);
    const onRetry = vi.fn();
    render(<RetryError error={failure} onRetry={onRetry} />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('data-transition', 'retry_later');
    expect(alert).toHaveTextContent(ENVELOPE_TRANSITION_COPY.retry_later.title);
    expect(alert).toHaveTextContent('corr-87654321');
    expect(alert).not.toHaveTextContent(/prisma|6f1c2d3e|SERVICE\.UNAVAILABLE/);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    // The typed action replaces the plain Retry: no duplicate button.
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('US-25.1: a raw Axios failure passed as cause keeps the context message', () => {
    render(
      <RetryError
        error="The schools list could not be loaded."
        cause={axiosFailure(403, envelope('AUTH.ACCESS_REMOVED', 'access_removed'))}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByText('The schools list could not be loaded.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveAttribute('data-transition', 'access_removed');
    // No handler for access_removed: the plain Retry stays available.
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('US-25.1: a proxy HTML failure is a typed unavailable outcome, not raw text', () => {
    const html = '<html><body>Captive portal login</body></html>';
    render(<RetryError error={wrapError(axiosFailure(502, html, 'text/html'))} onRetry={vi.fn()} />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('data-transition', 'unavailable');
    expect(alert).not.toHaveTextContent('Captive portal login');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('US-25.1: an indeterminate outcome offers a status check, never a plain Retry', () => {
    const onRetry = vi.fn();
    render(
      <RetryError
        error={wrapError(axiosFailure(202, envelope('PAYMENT.PENDING', 'provider_wait_and_check_status')))}
        onRetry={onRetry}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Check status' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('US-25.1: a non-HTTP Error falls back to the legacy alert with its message', () => {
    render(<RetryError error={new Error('Could not read cached roster')} onRetry={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not read cached roster');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
