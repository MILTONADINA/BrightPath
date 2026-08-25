import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

const localeMock = vi.hoisted(() => ({
  state: {
    supportedLocales: [],
    currentLocale: undefined as string | undefined,
    updatePreference: vi.fn(),
    isUpdating: false,
    isLoading: false,
    error: null as Error | null,
    retry: vi.fn(),
  },
}));

vi.mock('@/hooks/useLocale', () => ({
  useLocale: () => localeMock.state,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, sx: _sx, variant: _variant, size: _size, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { sx?: unknown; variant?: string; size?: string }) => (
    <button {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuContent: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div {...props}>{children}</div>,
  DropdownMenuItem: ({ children, sx: _sx, ...props }: React.HTMLAttributes<HTMLButtonElement> & { sx?: unknown }) => (
    <button {...props}>{children}</button>
  ),
}));

import { LanguageSelector } from '@/components/localization/LanguageSelector';

describe('LanguageSelector', () => {
  beforeEach(() => {
    localeMock.state.supportedLocales = [];
    localeMock.state.currentLocale = undefined;
    localeMock.state.updatePreference.mockReset();
    localeMock.state.isUpdating = false;
    localeMock.state.isLoading = false;
    localeMock.state.error = null;
    localeMock.state.retry.mockReset();
  });

  it('shows a disabled, non-claiming state while the preference is unknown', () => {
    localeMock.state.isLoading = true;

    render(<LanguageSelector />);

    expect(screen.getByRole('button', { name: 'Loading language preference' })).toBeDisabled();
    expect(screen.queryByText('English')).not.toBeInTheDocument();
  });

  it('shows a retryable unavailable state instead of claiming a locale on failure', () => {
    localeMock.state.error = new Error('locale service unavailable');

    render(<LanguageSelector />);
    fireEvent.click(screen.getByRole('button', { name: 'Language preference unavailable. Retry' }));

    expect(screen.getByText('Unavailable')).toBeInTheDocument();
    expect(screen.queryByText('English')).not.toBeInTheDocument();
    expect(localeMock.state.retry).toHaveBeenCalledTimes(1);
  });

  it('renders the resolved locale and forwards an explicit selection', () => {
    localeMock.state.supportedLocales = [
      { id: 'en', locale_code: 'en', locale_name: 'English', is_default: true },
      { id: 'fr', locale_code: 'fr', locale_name: 'Français', is_default: false },
    ] as never[];
    localeMock.state.currentLocale = 'en';

    render(<LanguageSelector />);
    fireEvent.click(screen.getByRole('button', { name: 'Français' }));

    expect(screen.getByRole('button', { name: 'Change language. Current language: English' })).toBeInTheDocument();
    expect(localeMock.state.updatePreference).toHaveBeenCalledWith({ locale_code: 'fr' });
  });
});
