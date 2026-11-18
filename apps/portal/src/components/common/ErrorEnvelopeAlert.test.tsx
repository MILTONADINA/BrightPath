/**
 * Feature 25 rows US-25.1, FR-001, FR-003, FR-005 - portal alert for the
 * registry-stamped error envelope. Story-free; the first case is the one
 * documented usage example (an Axios failure wrapped as ApiError).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { decodeErrorResponse, type ErrorOutcome } from '@brightpath/shared/api';
import { ErrorEnvelopeAlert } from './ErrorEnvelopeAlert';
import { ApiError, wrapError } from '@/lib/errors/ApiError';
import { ENVELOPE_TRANSITION_COPY } from '@/lib/errors/error-envelope-mapping';

function envelope(code: string, transition: string, details: Record<string, unknown> = {}) {
  return {
    success: false,
    data: null,
    error: {
      code,
      message: 'Internal: prisma.attendance_records failed for 6f1c2d3e',
      message_key: 'error.x',
      correlation_id: 'corr-12345678',
      envelope_version: 1,
      retryable: false,
      retryability: 'never',
      reconciliation: 'none',
      client_transition: transition,
      details,
    },
    meta: { timestamp: '2026-11-12T00:00:00.000Z', path: '/api/v1/x', method: 'POST' },
  };
}

const outcomeFor = (status: number, code: string, transition: string, details = {}): ErrorOutcome =>
  decodeErrorResponse({ status, contentType: 'application/json', body: envelope(code, transition, details) });

function axiosFailure(status: number, data: unknown, contentType = 'application/json') {
  return Object.assign(new Error('Request failed'), {
    isAxiosError: true,
    code: 'ERR_BAD_REQUEST',
    config: { method: 'post' },
    response: { status, headers: { 'content-type': contentType }, data },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('US-25.1 FR-001 FR-003 FR-005 ErrorEnvelopeAlert', () => {
  it('usage example: wrapError(axiosFailure) -> ApiError with envelope -> Alert with action', () => {
    const failure = wrapError(axiosFailure(409, envelope('SYNC.CONFLICT', 'review_conflict')), 'saving attendance');
    expect(failure).toBeInstanceOf(ApiError);
    expect(failure.registryCode).toBe('SYNC.CONFLICT');
    expect(failure.correlationId).toBe('corr-12345678');
    expect(failure.clientTransition).toBe('review_conflict');
    expect(failure.code).toBe('CONFLICT');
    expect(failure.statusCode).toBe(409);

    const review = vi.fn();
    render(<ErrorEnvelopeAlert error={failure} actions={{ review_conflict: review }} />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(ENVELOPE_TRANSITION_COPY.review_conflict.title);
    fireEvent.click(screen.getByRole('button', { name: 'Review changes' }));
    expect(review).toHaveBeenCalledWith(failure.envelope);
  });

  it('FR-003: never renders the server message, code, status or details', () => {
    render(<ErrorEnvelopeAlert error={outcomeFor(500, 'INTERNAL.ERROR', 'retry_later', { server_id: 'srv-9' })} />);
    const alert = screen.getByRole('alert');
    expect(alert).not.toHaveTextContent(/prisma|attendance_records|6f1c2d3e/);
    expect(alert).not.toHaveTextContent('INTERNAL.ERROR');
    expect(alert).not.toHaveTextContent('500');
    expect(alert).not.toHaveTextContent('srv-9');
    expect(alert).toHaveTextContent('corr-12345678');
  });

  it('FR-001: the action is driven by client_transition and hidden without a handler', () => {
    const { rerender } = render(<ErrorEnvelopeAlert error={outcomeFor(401, 'AUTH.SESSION.EXPIRED', 'sign_in_again')} />);
    expect(screen.queryByRole('button', { name: 'Sign in again' })).toBeNull();

    const signIn = vi.fn();
    rerender(
      <ErrorEnvelopeAlert
        error={outcomeFor(401, 'AUTH.SESSION.EXPIRED', 'sign_in_again')}
        actions={{ sign_in_again: signIn, retry_later: vi.fn() }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Sign in again' }));
    expect(signIn).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('FR-005: indeterminate outcomes offer a status check and never a retry or pay-again', () => {
    const actions = { check_result: vi.fn(), retry_later: vi.fn(), provider_wait_and_check_status: vi.fn() };
    const { rerender } = render(
      <ErrorEnvelopeAlert error={outcomeFor(409, 'IDEMPOTENCY.OUTCOME.INDETERMINATE', 'check_result')} actions={actions} />,
    );
    expect(screen.getByRole('button', { name: 'Check result' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(/do not pay or submit again/i);

    rerender(
      <ErrorEnvelopeAlert error={outcomeFor(503, 'PROVIDER.SERVICE.DEGRADED', 'provider_wait_and_check_status')} actions={actions} />,
    );
    expect(screen.getByRole('button', { name: 'Check status' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('FR-005: proxy HTML and unknown codes render the typed unavailable alert', () => {
    const proxy = wrapError(axiosFailure(502, '<html>Bad gateway</html>', 'text/html'));
    expect(proxy.envelope?.kind).toBe('nonJson');
    expect(proxy.clientTransition).toBe('unavailable');
    const { rerender } = render(<ErrorEnvelopeAlert error={proxy} />);
    expect(screen.getByRole('alert')).toHaveTextContent(ENVELOPE_TRANSITION_COPY.unavailable.title);
    expect(screen.getByRole('alert')).not.toHaveTextContent(/Bad gateway|html/i);
    expect(screen.queryByRole('button', { name: 'Copy reference' })).toBeNull();

    rerender(<ErrorEnvelopeAlert error={outcomeFor(418, 'BRAND.NEW', 'brand_new', { a: 1 })} />);
    expect(screen.getByRole('alert')).toHaveTextContent(ENVELOPE_TRANSITION_COPY.unavailable.title);
    expect(screen.getByRole('alert')).toHaveTextContent('corr-12345678');
  });

  it('US-25.1: the support reference can be copied and the result is announced', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<ErrorEnvelopeAlert error={outcomeFor(429, 'SYNC.QUEUE_FULL', 'retry_later', { retry_after: 3 })} />);
    expect(screen.getByRole('alert')).toHaveTextContent('try again in about 3 seconds');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy reference' }));
    });
    expect(writeText).toHaveBeenCalledWith('corr-12345678');
    expect(screen.getByRole('status')).toHaveTextContent('Reference copied.');
  });

  it('US-25.1: a clipboard failure is announced with a manual fallback', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    render(<ErrorEnvelopeAlert error={outcomeFor(500, 'INTERNAL.ERROR', 'retry_later')} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy reference' }));
    });
    expect(screen.getByRole('status')).toHaveTextContent(/Could not copy/);
  });

  it('WCAG 2.2 AA: alert is focusable on demand and every control has a name', () => {
    render(
      <ErrorEnvelopeAlert
        autoFocus
        error={outcomeFor(400, 'VALIDATION.FAILED', 'show_field_errors', { fields: ['email'] })}
      />,
    );
    const alert = screen.getByRole('alert');
    expect(alert).toHaveFocus();
    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveAccessibleName();
    }
    expect(screen.getByRole('button', { name: 'Copy reference' })).toHaveAccessibleDescription(/corr-12345678/);
  });

  it('renders nothing without an error or for an ApiError without an envelope', () => {
    const { container, rerender } = render(<ErrorEnvelopeAlert error={null} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<ErrorEnvelopeAlert error={new ApiError('legacy', 'UNKNOWN')} />);
    expect(container).toBeEmptyDOMElement();
  });
});
