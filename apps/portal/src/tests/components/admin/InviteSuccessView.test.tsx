import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, ...props }: any) => <input value={value} readOnly {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

import { InviteSuccessView } from '@/components/admin/InviteSuccessView';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('InviteSuccessView', () => {
  const defaultProps = {
    inviteLink: 'https://example.com/invite/abc123',
    tempPassword: 'TempPass123!',
    onClose: vi.fn(),
  };

  it('renders without crashing', () => {
    const { container } = wrap(<InviteSuccessView {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders the invite link', () => {
    const { getByDisplayValue } = wrap(<InviteSuccessView {...defaultProps} />);
    expect(getByDisplayValue('https://example.com/invite/abc123')).toBeTruthy();
  });

  it('renders the temp password', () => {
    const { getByDisplayValue } = wrap(<InviteSuccessView {...defaultProps} />);
    expect(getByDisplayValue('TempPass123!')).toBeTruthy();
  });

  it('renders success alert', () => {
    const { getByTestId } = wrap(<InviteSuccessView {...defaultProps} />);
    expect(getByTestId('alert')).toBeTruthy();
  });

  it('calls onClose when Done button is clicked', () => {
    const onClose = vi.fn();
    const { getByText } = wrap(<InviteSuccessView {...defaultProps} onClose={onClose} />);
    fireEvent.click(getByText('Done'));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('renders Invitation Link label', () => {
    const { getByText } = wrap(<InviteSuccessView {...defaultProps} />);
    expect(getByText('Invitation Link')).toBeTruthy();
  });

  it('renders Temporary Password label', () => {
    const { getByText } = wrap(<InviteSuccessView {...defaultProps} />);
    expect(getByText('Temporary Password')).toBeTruthy();
  });
});
