import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  updateUserProfile: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Amina Okafor', phone: '+254700111222', email: 'amina@school.test' },
    user: { id: 'u1' },
  }),
}));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/api/settings', () => ({ updateUserProfile: h.updateUserProfile }));
vi.mock('sonner', () => ({ toast: { success: h.toastSuccess, error: h.toastError } }));
vi.mock('@/components/settings/UserNotificationPrefs', () => ({ UserNotificationPrefs: () => <div data-testid="UserNotificationPrefs" /> }));
vi.mock('@/components/settings/PrivacySettings', () => ({ PrivacySettings: () => <div data-testid="PrivacySettings" /> }));

import { UserSettings } from '@/components/settings/UserSettings';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={qc}><UserSettings /></QueryClientProvider>);
};

describe('UserSettings', () => {
  beforeEach(() => {
    h.updateUserProfile.mockReset();
    h.toastSuccess.mockReset();
    h.toastError.mockReset();
  });

  it('prefills the profile, keeps email read-only and disables Save until something changes', () => {
    wrap();
    expect(screen.getByLabelText('Full Name')).toHaveValue('Amina Okafor');
    expect(screen.getByLabelText('Phone')).toHaveValue('+254700111222');
    expect(screen.getByLabelText('Email')).toBeDisabled();
    expect(screen.getByRole('button', { name: /Save Settings/ })).toBeDisabled();
  });

  it('rejects an invalid phone with an alert and does not call the API', () => {
    wrap();
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Settings/ }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a valid phone number');
    expect(screen.getByLabelText('Phone')).toHaveAttribute('aria-invalid', 'true');
    expect(h.updateUserProfile).not.toHaveBeenCalled();
  });

  it('saves the trimmed name and a cleared phone as null, then confirms', async () => {
    h.updateUserProfile.mockResolvedValue(undefined);
    wrap();
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: '  Amina O.  ' } });
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Settings/ }));
    await waitFor(() => expect(h.toastSuccess).toHaveBeenCalledWith('Settings saved successfully'));
    expect(h.updateUserProfile).toHaveBeenCalledWith({ full_name: 'Amina O.', phone: null });
  });

  it('reports a failed save with an error toast', async () => {
    h.updateUserProfile.mockRejectedValue(new Error('denied'));
    wrap();
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Amina Okafor-Bello' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Settings/ }));
    await waitFor(() => expect(h.toastError).toHaveBeenCalledWith('Failed to save settings. Please try again.'));
    expect(h.toastSuccess).not.toHaveBeenCalled();
  });
});
