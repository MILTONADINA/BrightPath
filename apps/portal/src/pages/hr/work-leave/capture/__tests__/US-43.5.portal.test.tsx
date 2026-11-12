/**
 * US-43.5 — Location and biometric monitoring are off unless separately
 * justified (portal). Scenario 1: ordinary attendance (manual entry) carries
 * no location and a missing location does not infer absence. Scenario 2:
 * biometric capture is off with no success path. Also the capture settings
 * states: denied, error distinct from empty, offline. Written, not yet run.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import CaptureSettingsPage from '../CaptureSettingsPage';
import TimeDayViewPage from '../../time/TimeDayViewPage';
import {
  SCHOOL,
  UNRESOLVED_DAY,
  apiError,
  capabilities,
  chooseDays,
  daysView,
  observation,
  routeGets,
  setOnline,
} from '../../time/__tests__/time-fixtures';

const geolocation = { getCurrentPosition: vi.fn(), watchPosition: vi.fn() };

function showSettings() {
  fireEvent.change(screen.getByLabelText(/school id/i), { target: { value: SCHOOL } });
  fireEvent.click(screen.getByRole('button', { name: /show settings/i }));
}

describe('US-43.5 location and biometric monitoring are off', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    geolocation.getCurrentPosition.mockReset();
    Object.defineProperty(window.navigator, 'geolocation', { configurable: true, value: geolocation });
    setOnline(true);
  });
  afterEach(() => {
    Object.defineProperty(window.navigator, 'geolocation', { configurable: true, value: undefined });
  });

  it('Scenario 1: recording attendance without a location requests and sends no location, and infers no absence', async () => {
    routeGets(get, { days: () => Promise.resolve(daysView([UNRESOLVED_DAY])) });
    post.mockResolvedValue({ data: observation() });
    const { container } = render(<TimeDayViewPage />);
    chooseDays();
    fireEvent.click(await screen.findByRole('button', { name: /add manual entry/i }));
    fireEvent.change(screen.getByLabelText(/^time\W*$/i), { target: { value: '07:45' } });
    fireEvent.change(screen.getByLabelText(/source and reason/i), { target: { value: 'Paper register' } });
    fireEvent.click(screen.getByRole('button', { name: /save entry/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const body = post.mock.calls[0][1];
    expect(Object.keys(body).some((k) => /lat|lon|geo|location|coord/i.test(k))).toBe(false);
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
    expect(container.textContent).not.toMatch(/\babsent\b/i);
  });

  it('Scenario 2: biometric capture is off and the screen offers no enrolment or success path', async () => {
    get.mockResolvedValue(capabilities());
    render(<CaptureSettingsPage />);
    showSettings();
    const row = await screen.findByTestId('capture-channel-BIOMETRIC');
    expect(within(row).getByRole('switch')).toBeDisabled();
    expect(screen.queryByRole('button', { name: /enrol|enroll|enable|turn on/i })).not.toBeInTheDocument();
    expect(screen.getByText(/never reads fingerprints, faces or any other biometric data/i)).toBeInTheDocument();
  });

  it('enabling location later is described as needing approval, not a toggle here', async () => {
    get.mockResolvedValue(capabilities());
    render(<CaptureSettingsPage />);
    expect(screen.getByText(/stay off unless an impact assessment and an accessible alternative are approved/i)).toBeInTheDocument();
  });

  it('a missing capability shows the denied state and no channel list', async () => {
    get.mockRejectedValue(apiError('WORK_LEAVE.CAPABILITY.NOT_GRANTED'));
    render(<CaptureSettingsPage />);
    showSettings();
    expect(await screen.findByTestId('work-leave-time-denied')).toHaveTextContent(/do not have permission/i);
    expect(screen.queryAllByRole('switch')).toHaveLength(0);
  });

  it('a failed read is an error distinct from an empty channel list', async () => {
    get.mockRejectedValueOnce(apiError('INTERNAL')).mockResolvedValueOnce({ data: { organization_id: SCHOOL, channels: [] } });
    render(<CaptureSettingsPage />);
    showSettings();
    expect(await screen.findByRole('alert')).toHaveAttribute('data-error-kind', 'unknown');
    expect(screen.queryByTestId('capture-empty')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByTestId('capture-empty')).toBeInTheDocument();
  });

  it('offline: nothing is read or stored and the screen says it works only while connected', () => {
    setOnline(false);
    render(<CaptureSettingsPage />);
    expect(screen.getByText(/you are offline/i)).toBeInTheDocument();
    showSettings();
    expect(screen.getByRole('button', { name: /show settings/i })).toBeDisabled();
    expect(get).not.toHaveBeenCalled();
  });
});
