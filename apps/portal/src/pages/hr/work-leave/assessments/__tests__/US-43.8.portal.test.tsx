/**
 * US-43.8 (AC BP-EMPLOYMENT-PERFORMANCE-AC-001 / -002): performance records
 * are reasoned, visible and cannot decide pay or discipline. Given a low
 * rating and an absence record cited as evidence, the screen shows the
 * reasons and evidence, offers response and appeal, states that no pay,
 * promotion, discipline or employment change follows, and shows no derived
 * consequence. Disabled, denied, not-found and offline states are distinct.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

const post = vi.fn();
const get = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: (...a: unknown[]) => post(...a), get: (...a: unknown[]) => get(...a) },
}));

import AssessmentsPage from '../AssessmentsPage';

const ASSESSMENT = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const codeError = (code: string) => Object.assign(new Error(code), { response: { status: 404, data: { error: { code } } } });

const lowRated = {
  id: ASSESSMENT,
  staff_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  purpose: 'DEVELOPMENT',
  current_version: 1,
  versions: [{
    version: 1,
    criteria_version_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
    source_refs: [{ kind: 'ABSENCE_RECORD', ref: 'term-1', version: '1' }],
    ratings: [{ criterion_code: 'PUNCTUALITY', rating: 'Below expectations' }],
    reasons: 'Late on several days; absence declared as a permitted input by the criteria.',
    corrects_version_id: null,
    recorded_at: '2026-03-05T10:00:00Z',
  }],
  responses: [],
  appeals: [],
};

async function open() {
  render(<AssessmentsPage />);
  fireEvent.change(screen.getByLabelText(/Assessment ID/), { target: { value: ASSESSMENT } });
  fireEvent.click(screen.getByRole('button', { name: 'Open assessment' }));
}

describe('US-43.8 performance records are reasoned, visible and cannot decide pay or discipline', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
  });
  afterEach(() => {
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
  });

  it('shows the reasons, the cited evidence and the non-effect statement for a low rating', async () => {
    get.mockResolvedValue({ data: lowRated });
    await open();
    await screen.findByText(/DEVELOPMENT assessment, version 1/);
    expect(screen.getByTestId('rating-PUNCTUALITY')).toHaveTextContent('Rated: Below expectations');
    expect(screen.getByText(/Late on several days/)).toBeInTheDocument();
    expect(screen.getByText('ABSENCE_RECORD: term-1')).toBeInTheDocument();
    expect(screen.getByText(/does not change pay, promotion, discipline or employment/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save response' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Appeal this assessment' })).toBeEnabled();
  });

  it('derives no consequence from a rating anywhere on the screen', async () => {
    get.mockResolvedValue({ data: lowRated });
    await open();
    await screen.findByText(/DEVELOPMENT assessment, version 1/);
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/salary|deduct|dismiss|demot|warning letter|pay (cut|change|reduc)|disciplinary action|terminat/i);
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the criteria codes and says when their wording is not available', async () => {
    get.mockResolvedValue({ data: lowRated });
    await open();
    await screen.findByText(/DEVELOPMENT assessment, version 1/);
    expect(screen.getByTestId('criteria-text-unavailable')).toBeInTheDocument();
    expect(screen.getByText('PUNCTUALITY')).toBeInTheDocument();
  });

  it('renders the denied state for the disabled-operation code', async () => {
    get.mockRejectedValue(codeError('RELEASE.OPERATION.DISABLED'));
    await open();
    expect(await screen.findByTestId('work-leave-denied')).toHaveTextContent(/not available in this release/);
  });

  it('renders the denied state when the capability is not granted', async () => {
    get.mockRejectedValue(Object.assign(new Error('x'), { response: { status: 403, data: { error: { code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED' } } } }));
    await open();
    expect(await screen.findByTestId('work-leave-denied')).toHaveTextContent(/do not have permission/);
  });

  it('shows not-found as an error distinct from empty', async () => {
    get.mockRejectedValue(codeError('WORK_LEAVE.NOT_FOUND'));
    await open();
    expect(await screen.findByText(/No assessment was found in your scope/)).toBeInTheDocument();
    expect(screen.queryByTestId('assessment-none-open')).not.toBeInTheDocument();
  });

  it('shows the offline state and disables actions when the browser goes offline', async () => {
    render(<AssessmentsPage />);
    act(() => {
      Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByText('You are offline')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Assessment ID/), { target: { value: ASSESSMENT } });
    expect(screen.getByRole('button', { name: 'Open assessment' })).toBeDisabled();
    expect(get).not.toHaveBeenCalled();
  });
});
