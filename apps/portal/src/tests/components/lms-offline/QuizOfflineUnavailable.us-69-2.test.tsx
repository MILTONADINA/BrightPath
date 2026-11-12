/**
 * US-69.2 (BP-BLUEPRINT-0675-AC-001): without the offline-quiz proof receipts
 * the quiz is unavailable offline and the screen states how to continue when
 * connected; no timer starts offline and nothing is stored on the device.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QuizOfflineUnavailable } from '@/components/lms-offline/QuizOfflineUnavailable';
import { toLmsOfflineError } from '@/components/lms-offline/lms-offline-errors';
import { useLmsQuizOfflinePackage } from '@/hooks/useLmsOfflineContent';
import { httpError, ORG_ID, QUIZ_ID, renderWithQuery, setOnline } from './lms-offline-test-utils';

const get = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: vi.fn() },
}));

const unavailable = () =>
  httpError(409, 'LMS_OFFLINE.QUIZ.UNAVAILABLE', {
    recovery: 'continue_online_when_connected',
    reason: 'proofs_missing',
  });

describe('US-69.2 quiz offline unavailable', () => {
  beforeEach(() => {
    get.mockReset();
    setOnline(true, false);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('maps the 409 LMS_OFFLINE.QUIZ.UNAVAILABLE envelope to the typed connected recovery path', () => {
    expect(toLmsOfflineError(unavailable())).toEqual({
      kind: 'quiz_unavailable',
      code: 'LMS_OFFLINE.QUIZ.UNAVAILABLE',
      recovery: 'continue_online_when_connected',
    });
  });

  it('states that the quiz needs a connection and offers the online path while connected', () => {
    const onContinueOnline = vi.fn();
    render(
      <QuizOfflineUnavailable error={toLmsOfflineError(unavailable())} onContinueOnline={onContinueOnline} />,
    );
    expect(
      screen.getByRole('heading', { name: 'This quiz needs a connection. Connect to start.' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue online' }));
    expect(onContinueOnline).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('SERVER-MESSAGE-MUST-NOT-RENDER')).not.toBeInTheDocument();
  });

  it('starts no timer and offers no start action while offline', () => {
    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');
    setOnline(false, false);
    render(<QuizOfflineUnavailable error={toLmsOfflineError(unavailable())} onContinueOnline={vi.fn()} />);
    expect(setIntervalSpy).not.toHaveBeenCalled();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    expect(document.body.textContent ?? '').not.toMatch(/\d{1,2}:\d{2}/);
    expect(screen.queryByRole('button', { name: 'Continue online' })).not.toBeInTheDocument();
    expect(screen.getByTestId('quiz-offline-waiting')).toHaveTextContent(
      'You are offline. When you are connected, continue the quiz online.',
    );
  });

  it('presents no action for a recovery key the portal does not know (deny by default)', () => {
    const err = toLmsOfflineError(
      httpError(409, 'LMS_OFFLINE.QUIZ.UNAVAILABLE', { recovery: 'download_now' }),
    );
    render(<QuizOfflineUnavailable error={err} onContinueOnline={vi.fn()} />);
    expect(screen.getByTestId('quiz-offline-unavailable')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows one neutral text for a disabled operation or an out-of-scope quiz (no existence leak)', () => {
    for (const code of ['RELEASE.OPERATION.DISABLED', 'LMS_OFFLINE.RESOURCE.NOT_FOUND']) {
      const { unmount } = render(<QuizOfflineUnavailable error={toLmsOfflineError(httpError(404, code))} />);
      expect(screen.getByText('Offline use is not available.')).toBeInTheDocument();
      expect(screen.queryByRole('heading')).not.toBeInTheDocument();
      unmount();
    }
  });

  it('requests the package from NestJS with the school scope and device id, and stores nothing', async () => {
    get.mockRejectedValueOnce(unavailable());
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const { wrapper } = renderWithQuery(<div />);
    const { result } = renderHook(() => useLmsQuizOfflinePackage(), { wrapper });
    result.current.mutate({ quizId: QUIZ_ID, organizationId: ORG_ID, deviceId: 'dev-1' });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(get).toHaveBeenCalledWith(`/lms/quizzes/${QUIZ_ID}/offline-package`, {
      params: { organization_id: ORG_ID, device_id: 'dev-1' },
    });
    expect(toLmsOfflineError(result.current.error).kind).toBe('quiz_unavailable');
    expect(setItem).not.toHaveBeenCalled();
  });
});
