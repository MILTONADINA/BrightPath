/**
 * FR-009 (BP-EMPLOYMENT-CLOCK-BIOMETRIC-001), portal: biometric-origin
 * capture defaults off; the settings screen shows it off with the reason and
 * no enable path; no browser biometric/credential API is touched and the
 * portal client has no biometric write. Written, not yet run.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import * as timeClient from '@/lib/api/work-leave/time';
import CaptureSettingsPage from '../CaptureSettingsPage';
import { SCHOOL, capabilities, setOnline } from '../../time/__tests__/time-fixtures';

const credentials = { create: vi.fn(), get: vi.fn() };

function showSettings() {
  fireEvent.change(screen.getByLabelText(/school id/i), { target: { value: SCHOOL } });
  fireEvent.click(screen.getByRole('button', { name: /show settings/i }));
}

describe('FR-009 biometric capture defaults off', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    credentials.create.mockReset();
    credentials.get.mockReset();
    Object.defineProperty(window.navigator, 'credentials', { configurable: true, value: credentials });
    setOnline(true);
  });
  afterEach(() => {
    Object.defineProperty(window.navigator, 'credentials', { configurable: true, value: undefined });
  });

  it('shows biometric Off with the reason, and the switch is disabled', async () => {
    get.mockResolvedValue(capabilities());
    render(<CaptureSettingsPage />);
    showSettings();
    const row = await screen.findByTestId('capture-channel-BIOMETRIC');
    expect(within(row).getByTestId('capture-channel-state')).toHaveTextContent('Off');
    expect(within(row).getByText('Requires impact assessment and accessible alternative')).toBeInTheDocument();
    const toggle = within(row).getByRole('switch', { name: /biometric/i });
    expect(toggle).toBeDisabled();
    expect(toggle).not.toBeChecked();
  });

  it('every channel switch is read-only, even one the backend reports on', async () => {
    get.mockResolvedValue(capabilities({ QR: true }));
    render(<CaptureSettingsPage />);
    showSettings();
    await screen.findByTestId('capture-channel-QR');
    const switches = screen.getAllByRole('switch');
    expect(switches).toHaveLength(5);
    for (const s of switches) expect(s).toBeDisabled();
    expect(within(screen.getByTestId('capture-channel-QR')).getByTestId('capture-channel-state')).toHaveTextContent('On');
  });

  it('never calls a WebAuthn or credential API and never posts anything', async () => {
    get.mockResolvedValue(capabilities());
    render(<CaptureSettingsPage />);
    showSettings();
    await screen.findByTestId('capture-channel-BIOMETRIC');
    for (const s of screen.getAllByRole('switch')) fireEvent.click(s);
    expect(credentials.create).not.toHaveBeenCalled();
    expect(credentials.get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it('the portal client exposes no biometric, location or capability-write call', () => {
    const exported = Object.keys(timeClient);
    expect(exported.some((name) => /biometric|location|enable|setCapture|writeCapture/i.test(name))).toBe(false);
  });
});
