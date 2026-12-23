import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scrollarea" {...props}>{children}</div>
}));

import { CSVImportResult } from '@/components/csv/CSVImportResult';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CSVImportResult', () => {
  it('shows no failure count or error list when every row imported', () => {
    const result = { success: 5, failed: 0, errors: [] };
    const { getByText, queryByText } = wrap(<CSVImportResult result={result} />);
    expect(getByText('5 imported')).toBeInTheDocument();
    expect(queryByText(/failed$/)).toBeNull();
  });

  it('displays the success count', () => {
    const result = { success: 10, failed: 0, errors: [] };
    const { getByText } = wrap(<CSVImportResult result={result} />);
    expect(getByText('10 imported')).toBeTruthy();
  });

  it('does not show failed section when failed is 0', () => {
    const result = { success: 5, failed: 0, errors: [] };
    const { queryByText } = wrap(<CSVImportResult result={result} />);
    expect(queryByText(/failed/)).toBeNull();
  });

  it('displays the failed count when failed > 0', () => {
    const result = { success: 3, failed: 2, errors: ['Row 4: Invalid email', 'Row 5: Missing name'] };
    const { getByText } = wrap(<CSVImportResult result={result} />);
    expect(getByText('2 failed')).toBeTruthy();
  });

  it('shows error messages in scroll area when there are failures', () => {
    const result = { success: 3, failed: 2, errors: ['Row 4: Invalid email', 'Row 5: Missing name'] };
    const { getByText } = wrap(<CSVImportResult result={result} />);
    expect(getByText('Row 4: Invalid email')).toBeTruthy();
    expect(getByText('Row 5: Missing name')).toBeTruthy();
  });

  it('does not claim an import returned credentials or invitation links', () => {
    const result = {
      success: 2,
      failed: 0,
      errors: [],
      invitations: [
        {
          email: 'student@school.com',
          name: 'John Doe',
          invitationUrl: 'https://app.example/accept-invitation?token=abc',
          notificationSent: true,
        },
      ]
    };
    const { queryByText } = wrap(<CSVImportResult result={result} />);
    expect(queryByText('Secure invitation links')).toBeNull();
    expect(queryByText(/temporary/i)).toBeNull();
  });
});
