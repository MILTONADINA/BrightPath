/**
 * US-90.12 (BP-BLUEPRINT-0590-AC-001): a changed GPA cache cannot impose probation or
 * discontinuation. The standing page reads only the decision projection, never a GPA,
 * and renders no GPA-derived standing or honour label.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { AxiosError } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import AcademicStanding from '@/pages/tertiary/AcademicStanding';

const STUDENT = '11111111-1111-4111-8111-111111111111';

function httpError(status: number, code: string) {
  const error = new AxiosError(code, 'ERR_BAD_RESPONSE');
  error.response = { status, data: { error: { code, message: code } }, statusText: '', headers: {}, config: {} as never };
  return error;
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}><AcademicStanding /></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText(/learner id/i), { target: { value: STUDENT } });
  fireEvent.click(screen.getByRole('button', { name: /show decisions/i }));
}

describe('US-90.12 standing is a reasoned decision, not a cached GPA', () => {
  const originalOnLine = navigator.onLine;
  beforeEach(() => { get.mockReset(); post.mockReset(); });
  afterEach(() => {
    Object.defineProperty(navigator, 'onLine', { value: originalOnLine, configurable: true });
  });

  it('BP-BLUEPRINT-0590-AC-001 keeps standing a reasoned appealable decision not imposed by a cached GPA', async () => {
    get.mockResolvedValue({ data: {
      student_id: STUDENT, academic_standing: 'good_standing',
      decision_id: '22222222-2222-4222-8222-222222222222', effective_at: '2026-09-01T00:00:00.000Z',
    } });
    renderPage();
    expect(await screen.findByText('Latest decision: Good standing')).toBeTruthy();
    // Only the decision projection is read; no GPA record or cache is consulted.
    for (const [url] of get.mock.calls) {
      expect(String(url)).not.toMatch(/gpa/i);
    }
    expect(get).toHaveBeenCalledWith(`/grades/students/${STUDENT}/standing`);
    for (const label of ["Dean's List", "President's List", 'Academic Probation', 'Cumulative GPA']) {
      expect(screen.queryByText(label)).toBeNull();
    }
  });

  it('shows the denied state when the caller holds no current authority', async () => {
    get.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    renderPage();
    expect(await screen.findByTestId('decision-denied')).toBeTruthy();
  });

  it('shows error with retry, and retry re-reads the decision', async () => {
    get.mockRejectedValueOnce(httpError(500, 'INTERNAL')).mockRejectedValueOnce(httpError(404, 'STANDING.DECISION.NONE'));
    renderPage();
    const alert = await screen.findByTestId('decision-error');
    fireEvent.click(alert.querySelector('button') as HTMLButtonElement);
    expect(await screen.findByText('No standing decision')).toBeTruthy();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('is online-only: offline disables recording and nothing is sent', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    get.mockRejectedValue(httpError(404, 'STANDING.DECISION.NONE'));
    renderPage();
    expect(await screen.findByText('You are offline')).toBeTruthy();
    const button = screen.getByRole('button', { name: /record standing decision/i }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(post).not.toHaveBeenCalled();
  });

  it('classifies a 409 as the conflict state (reload before retrying)', async () => {
    const { classifyDecisionError } = await import('@/lib/api/academic-decisions');
    expect(classifyDecisionError(httpError(409, 'STANDING.APPEAL.CONFLICT')).kind).toBe('conflict');
  });
});
