import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Alert', () => {
  it('renders without crashing', () => {
    wrap(<Alert>Alert content</Alert>);
    expect(screen.getByText('Alert content')).toBeTruthy();
  });

  it('renders with default variant (info severity)', () => {
    const { container } = wrap(<Alert variant="default">Info message</Alert>);
    // MUI Alert with severity="info"
    expect(container.querySelector('.MuiAlert-root')).toBeTruthy();
  });

  it('renders with destructive variant (error severity)', () => {
    const { container } = wrap(<Alert variant="destructive">Error message</Alert>);
    expect(container.querySelector('.MuiAlert-colorError, .MuiAlert-standardError')).toBeTruthy();
  });

  it('renders with success variant', () => {
    const { container } = wrap(<Alert variant="success">Success message</Alert>);
    expect(container.querySelector('.MuiAlert-colorSuccess, .MuiAlert-standardSuccess')).toBeTruthy();
  });

  it('renders children', () => {
    wrap(<Alert><span>child text</span></Alert>);
    expect(screen.getByText('child text')).toBeTruthy();
  });

  it('applies className', () => {
    const { container } = wrap(<Alert className="my-alert">Text</Alert>);
    expect(container.querySelector('.my-alert')).toBeTruthy();
  });

  it('has displayName', () => {
    expect(Alert.displayName).toBe('Alert');
  });
});

describe('AlertTitle', () => {
  it('renders title text', () => {
    wrap(<Alert><AlertTitle>My Title</AlertTitle></Alert>);
    expect(screen.getByText('My Title')).toBeTruthy();
  });

  it('has displayName', () => {
    expect(AlertTitle.displayName).toBe('AlertTitle');
  });
});

describe('AlertDescription', () => {
  it('renders description text', () => {
    wrap(<Alert><AlertDescription>Some description</AlertDescription></Alert>);
    expect(screen.getByText('Some description')).toBeTruthy();
  });

  it('has displayName', () => {
    expect(AlertDescription.displayName).toBe('AlertDescription');
  });

  it('renders children nodes', () => {
    wrap(
      <Alert>
        <AlertDescription>
          <strong>Bold</strong> text
        </AlertDescription>
      </Alert>
    );
    expect(screen.getByText('Bold')).toBeTruthy();
  });
});

describe('Alert composition', () => {
  it('renders Alert with title and description together', () => {
    wrap(
      <Alert variant="destructive">
        <AlertTitle>Error Occurred</AlertTitle>
        <AlertDescription>Please try again later.</AlertDescription>
      </Alert>
    );
    expect(screen.getByText('Error Occurred')).toBeTruthy();
    expect(screen.getByText('Please try again later.')).toBeTruthy();
  });
});
