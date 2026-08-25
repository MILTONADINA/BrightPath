import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@mui/material/styles', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@emotion/react', () => ({
  CacheProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@emotion/cache', () => ({ default: vi.fn(() => ({})) }));
vi.mock('stylis', () => ({ prefixer: vi.fn() }));
vi.mock('stylis-plugin-rtl', () => ({ default: vi.fn() }));
vi.mock('@/i18n/config', () => ({
  default: { language: 'en', on: vi.fn(), off: vi.fn() },
}));
vi.mock('@/theme/muiTheme', () => ({ createAppTheme: vi.fn(() => ({})) }));
vi.mock('@/lib/api/tenant', () => ({ fetchTenantConfigTable: vi.fn() }));

import { DirectionProvider } from '@/components/DirectionProvider';
import { fetchTenantConfigTable } from '@/lib/api/tenant';
import { createAppTheme } from '@/theme/muiTheme';

describe('DirectionProvider tenant branding', () => {
  beforeEach(() => vi.clearAllMocks());

  it('applies authoritative tenant colors while ignoring unrelated config', async () => {
    vi.mocked(fetchTenantConfigTable).mockResolvedValue({
      primary_color: '#0066cc',
      secondary_color: '#4f46e5',
      language: 'sw',
    } as never);

    render(<DirectionProvider><div>child</div></DirectionProvider>);

    await waitFor(() => {
      expect(createAppTheme).toHaveBeenLastCalledWith('light', {
        primaryColor: '#0066cc',
        secondaryColor: '#4f46e5',
      }, 'ltr');
    });
  });

  it('keeps the neutral theme when branding cannot be read', async () => {
    vi.mocked(fetchTenantConfigTable).mockRejectedValue(new Error('offline'));

    render(<DirectionProvider><div>child</div></DirectionProvider>);

    await waitFor(() => {
      expect(createAppTheme).toHaveBeenLastCalledWith('light', undefined, 'ltr');
    });
  });
});
