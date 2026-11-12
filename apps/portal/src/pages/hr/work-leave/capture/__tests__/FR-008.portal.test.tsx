/**
 * FR-008 (BP-EMPLOYMENT-CLOCK-LOCATION-001), portal: work-location evidence
 * defaults off; the capture settings screen shows it off with the reason
 * "Requires impact assessment and accessible alternative", offers no way to
 * switch it on and never requests the browser location. Written, not yet run.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import { getWorkLeaveCaptureCapabilities } from '@/lib/api/work-leave/time';
import CaptureSettingsPage from '../CaptureSettingsPage';
import { SCHOOL, capabilities, setOnline } from '../../time/__tests__/time-fixtures';

const geolocation = { getCurrentPosition: vi.fn(), watchPosition: vi.fn() };

function showSettings() {
  fireEvent.change(screen.getByLabelText(/school id/i), { target: { value: SCHOOL } });
  fireEvent.click(screen.getByRole('button', { name: /show settings/i }));
}

describe('FR-008 location capture defaults off', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    geolocation.getCurrentPosition.mockReset();
    geolocation.watchPosition.mockReset();
    Object.defineProperty(window.navigator, 'geolocation', { configurable: true, value: geolocation });
    setOnline(true);
  });
  afterEach(() => {
    Object.defineProperty(window.navigator, 'geolocation', { configurable: true, value: undefined });
  });

  it('reads the effective settings through the backend for the named school', async () => {
    get.mockResolvedValue(capabilities());
    const caps = await getWorkLeaveCaptureCapabilities(SCHOOL);
    expect(get).toHaveBeenCalledWith(`/staff/capture-capabilities/${SCHOOL}`);
    expect(caps.channels.find((c) => c.channel === 'LOCATION')?.enabled).toBe(false);
  });

  it('shows location Off with the impact-assessment reason, and its switch cannot be turned on', async () => {
    get.mockResolvedValue(capabilities());
    render(<CaptureSettingsPage />);
    showSettings();
    const row = await screen.findByTestId('capture-channel-LOCATION');
    expect(within(row).getByTestId('capture-channel-state')).toHaveTextContent('Off');
    expect(within(row).getByText('Requires impact assessment and accessible alternative')).toBeInTheDocument();
    const toggle = within(row).getByRole('switch', { name: /location/i });
    expect(toggle).toBeDisabled();
    expect(toggle).not.toBeChecked();
    expect(toggle).toHaveAccessibleDescription('Requires impact assessment and accessible alternative');
    fireEvent.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(post).not.toHaveBeenCalled();
  });

  it('never requests or watches the browser location', async () => {
    get.mockResolvedValue(capabilities());
    render(<CaptureSettingsPage />);
    showSettings();
    await screen.findByTestId('capture-channel-LOCATION');
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
    expect(geolocation.watchPosition).not.toHaveBeenCalled();
    expect(screen.getByText(/never asks for your location/i)).toBeInTheDocument();
  });

  it('says changes are made by the approval process', async () => {
    get.mockResolvedValue(capabilities());
    render(<CaptureSettingsPage />);
    expect(screen.getByText(/changes are made by the approval process/i)).toBeInTheDocument();
  });
});
