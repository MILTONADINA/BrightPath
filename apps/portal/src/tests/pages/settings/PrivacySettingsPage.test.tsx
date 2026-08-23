import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const setConsentMutate = vi.fn();
const exportInvoke = vi.fn().mockResolvedValue({ profile: { id: 'u1' } });
const toastSuccess = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useUserConsents', () => ({
  useUserConsents: () => ({
    isLoading: false,
    setConsent: { mutate: setConsentMutate, isPending: false },
    statuses: [
      {
        definition: { purpose: 'privacy_policy', label: 'Privacy Policy', description: 'desc', version: '2026-05-29', href: '/privacy', required: true },
        current: { id: 'c1', user_id: 'u1', tenant_id: null, purpose: 'privacy_policy', version: '2026-05-29', accepted: true, accepted_at: '2026-05-29T00:00:00Z', ip_address: null, created_at: '2026-05-29T00:00:00Z' },
        accepted: true,
        outdated: false,
      },
      {
        definition: { purpose: 'terms_of_service', label: 'Terms of Service', description: 'desc', version: '2026-05-29', href: '/terms', required: true },
        current: null,
        accepted: false,
        outdated: false,
      },
    ],
  }),
}));

vi.mock('@/lib/services/edgeFunctionService', () => ({
  invokeEdgeFunction: (...args: unknown[]) => exportInvoke(...args),
}));

vi.mock('@/lib/utils/download', () => ({ downloadBlob: vi.fn() }));

vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <div data-testid="pageheader">{title}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div>{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children }: any) => <div>{children}</div>,
  AlertDialogAction: ({ children, ...props }: any) => <button {...props}>{children}</button>,
  AlertDialogCancel: ({ children }: any) => <button>{children}</button>,
  AlertDialogContent: ({ children }: any) => <div>{children}</div>,
  AlertDialogDescription: ({ children }: any) => <div>{children}</div>,
  AlertDialogFooter: ({ children }: any) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: any) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: any) => <div>{children}</div>,
  AlertDialogTrigger: ({ children }: any) => <div>{children}</div>,
}));

import PrivacySettingsPage from '@/pages/settings/PrivacySettingsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PrivacySettingsPage', () => {
  beforeEach(() => {
    setConsentMutate.mockClear();
    exportInvoke.mockClear();
    toastSuccess.mockClear();
  });

  it('renders the privacy header and both consent purposes', () => {
    wrap(<PrivacySettingsPage />);
    expect(screen.getByTestId('pageheader')).toHaveTextContent('Privacy & My Data');
    expect(screen.getByText('Privacy Policy')).toBeTruthy();
    expect(screen.getByText('Terms of Service')).toBeTruthy();
  });

  it('offers Withdraw for an accepted consent and Accept for a missing one', () => {
    wrap(<PrivacySettingsPage />);
    expect(screen.getByText('Withdraw')).toBeTruthy();
    expect(screen.getByText('Accept')).toBeTruthy();
  });

  it('withdraws an accepted consent on click', () => {
    wrap(<PrivacySettingsPage />);
    fireEvent.click(screen.getByText('Withdraw'));
    expect(setConsentMutate).toHaveBeenCalledWith({ purpose: 'privacy_policy', accepted: false });
  });

  it('accepts a not-yet-accepted consent on click', () => {
    wrap(<PrivacySettingsPage />);
    fireEvent.click(screen.getByText('Accept'));
    expect(setConsentMutate).toHaveBeenCalledWith({ purpose: 'terms_of_service', accepted: true });
  });

  it('invokes the gdpr-export-data edge function on Download my data', async () => {
    wrap(<PrivacySettingsPage />);
    const downloadBtn = screen
      .getAllByRole('button')
      .find((b) => (b.textContent ?? '').includes('Download my data')) as HTMLButtonElement;
    expect(downloadBtn).toBeTruthy();
    fireEvent.click(downloadBtn);
    await waitFor(() =>
      expect(exportInvoke).toHaveBeenCalledWith('gdpr-export-data')
    );
  });

  it('disables the delete button until the confirm phrase is typed', () => {
    wrap(<PrivacySettingsPage />);
    const findDeleteBtn = () =>
      screen
        .getAllByRole('button')
        .find((b) => b.textContent === 'Request account erasure') as HTMLButtonElement;
    expect(findDeleteBtn().disabled).toBe(true);
    const input = screen.getByTestId('input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'REQUEST ACCOUNT ERASURE' } });
    expect(findDeleteBtn().disabled).toBe(false);
  });

  it('INV-TRUTH-003: describes only the durable request and account deactivation', () => {
    wrap(<PrivacySettingsPage />);
    const description = screen.getByText(
      'This will record an erasure request and deactivate your account immediately. No automatic data erasure is currently scheduled; contact support to arrange completion.'
    );
    expect(description).toBeVisible();
    expect(description).not.toHaveTextContent(/within 30 days|will be deleted/i);
  });

  it('INV-TRUTH-003: success never echoes an unsupported server-side erasure promise', async () => {
    exportInvoke.mockResolvedValueOnce({
      success: true,
      message: 'Deletion request received. Your data will be deleted within 30 days.',
    });
    wrap(<PrivacySettingsPage />);
    fireEvent.change(screen.getByTestId('input'), {
      target: { value: 'REQUEST ACCOUNT ERASURE' },
    });
    fireEvent.click(screen.getByText('Record request and deactivate'));

    await waitFor(() =>
      expect(exportInvoke).toHaveBeenCalledWith('gdpr-delete-data', { confirmDelete: true })
    );
    expect(toastSuccess).toHaveBeenCalledWith(
      'Erasure request recorded. Your account has been deactivated. No automatic data erasure is currently scheduled; contact support to arrange completion.'
    );
  });
});
