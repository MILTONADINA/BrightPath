import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, className, ...props }: any) => (
    <div data-testid="card" className={className} {...props}>{children}</div>
  ),
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size, ...props }: any) => (
    <button onClick={onClick} data-variant={variant} {...props}>{children}</button>
  ),
}));

import {
  EmptyState,
  NoDataEmptyState,
  SearchEmptyState,
  PermissionEmptyState,
} from '@/components/shared/EmptyState';

const MockIcon = ({ sx, 'aria-hidden': ariaHidden }: any) => (
  <svg data-testid="empty-icon" aria-hidden={ariaHidden} />
);

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('EmptyState', () => {
  it('renders the card', () => {
    wrap(<EmptyState title="No records" />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows the title', () => {
    wrap(<EmptyState title="No students found" />);
    expect(screen.getByText('No students found')).toBeTruthy();
  });

  it('shows description when provided', () => {
    wrap(<EmptyState title="No data" description="Add your first record to get started" />);
    expect(screen.getByText('Add your first record to get started')).toBeTruthy();
  });

  it('does not show description when omitted', () => {
    wrap(<EmptyState title="No data" />);
    expect(screen.queryByText(/Add your first/)).toBeNull();
  });

  it('renders icon when provided', () => {
    wrap(<EmptyState title="No data" icon={MockIcon as any} />);
    expect(screen.getByTestId('empty-icon')).toBeTruthy();
  });

  it('does not render icon when not provided', () => {
    wrap(<EmptyState title="No data" />);
    expect(screen.queryByTestId('empty-icon')).toBeNull();
  });

  it('shows action button when actionLabel and onAction provided', () => {
    wrap(<EmptyState title="No data" actionLabel="Add Student" onAction={vi.fn()} />);
    expect(screen.getByText('Add Student')).toBeTruthy();
  });

  it('does not show action button when onAction is missing', () => {
    wrap(<EmptyState title="No data" actionLabel="Add Student" />);
    expect(screen.queryByText('Add Student')).toBeNull();
  });

  it('calls onAction when primary button clicked', () => {
    const onAction = vi.fn();
    wrap(<EmptyState title="No data" actionLabel="Add" onAction={onAction} />);
    fireEvent.click(screen.getByText('Add'));
    expect(onAction).toHaveBeenCalled();
  });

  it('shows secondary action button when provided', () => {
    wrap(<EmptyState title="No data" secondaryActionLabel="Import" onSecondaryAction={vi.fn()} />);
    expect(screen.getByText('Import')).toBeTruthy();
  });

  it('calls onSecondaryAction when secondary button clicked', () => {
    const onSecondaryAction = vi.fn();
    wrap(<EmptyState title="No data" secondaryActionLabel="Import" onSecondaryAction={onSecondaryAction} />);
    fireEvent.click(screen.getByText('Import'));
    expect(onSecondaryAction).toHaveBeenCalled();
  });

  it('renders both action buttons simultaneously', () => {
    wrap(
      <EmptyState
        title="No data"
        actionLabel="Add"
        onAction={vi.fn()}
        secondaryActionLabel="Import"
        onSecondaryAction={vi.fn()}
      />
    );
    expect(screen.getByText('Add')).toBeTruthy();
    expect(screen.getByText('Import')).toBeTruthy();
  });
});

describe('NoDataEmptyState', () => {
  it('shows no Students found title', () => {
    wrap(<NoDataEmptyState resourceName="Students" />);
    expect(screen.getByText('No Students found')).toBeTruthy();
  });

  it('shows default actionLabel based on resource name', () => {
    wrap(<NoDataEmptyState resourceName="Teachers" onAction={vi.fn()} />);
    expect(screen.getByText('Add Teachers')).toBeTruthy();
  });

  it('calls onAction', () => {
    const onAction = vi.fn();
    wrap(<NoDataEmptyState resourceName="Students" onAction={onAction} />);
    fireEvent.click(screen.getByText('Add Students'));
    expect(onAction).toHaveBeenCalled();
  });
});

describe('SearchEmptyState', () => {
  it('shows No results found title', () => {
    wrap(<SearchEmptyState searchQuery="xyz" />);
    expect(screen.getByText('No results found')).toBeTruthy();
  });

  it('shows the search query in description', () => {
    wrap(<SearchEmptyState searchQuery="Alice" />);
    expect(screen.getByText(/"Alice"/)).toBeTruthy();
  });

  it('shows Clear search button', () => {
    wrap(<SearchEmptyState searchQuery="Alice" onClear={vi.fn()} />);
    expect(screen.getByText('Clear search')).toBeTruthy();
  });

  it('calls onClear when Clear search clicked', () => {
    const onClear = vi.fn();
    wrap(<SearchEmptyState searchQuery="Alice" onClear={onClear} />);
    fireEvent.click(screen.getByText('Clear search'));
    expect(onClear).toHaveBeenCalled();
  });
});

describe('PermissionEmptyState', () => {
  it('shows Access Restricted title', () => {
    wrap(<PermissionEmptyState />);
    expect(screen.getByText('Access Restricted')).toBeTruthy();
  });

  it('shows default description when no requiredRole', () => {
    wrap(<PermissionEmptyState />);
    expect(screen.getByText(/You don't have permission/)).toBeTruthy();
  });

  it('shows role-specific description', () => {
    wrap(<PermissionEmptyState requiredRole="Admin" />);
    expect(screen.getByText(/requires Admin role/)).toBeTruthy();
  });

  it('shows Upgrade Plan button when onUpgrade provided', () => {
    wrap(<PermissionEmptyState onUpgrade={vi.fn()} />);
    expect(screen.getByText('Upgrade Plan')).toBeTruthy();
  });
});
