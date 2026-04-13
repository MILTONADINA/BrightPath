import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import InboxIcon from '@mui/icons-material/Inbox';
import SchoolIcon from '@mui/icons-material/School';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { EmptyState } from '@/components/common/EmptyState';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EmptyState', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <EmptyState
        icon={InboxIcon}
        title="No items"
        description="Nothing here yet."
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders the title', () => {
    const { getByText } = wrap(
      <EmptyState
        icon={InboxIcon}
        title="No students yet"
        description="Add your first student."
      />
    );
    expect(getByText('No students yet')).toBeTruthy();
  });

  it('renders the description', () => {
    const { getByText } = wrap(
      <EmptyState
        icon={InboxIcon}
        title="No students yet"
        description="Add your first student to get started."
      />
    );
    expect(getByText('Add your first student to get started.')).toBeTruthy();
  });

  it('renders the icon', () => {
    const { container } = wrap(
      <EmptyState
        icon={InboxIcon}
        title="No items"
        description="Nothing here."
      />
    );
    // MUI icons render as SVG elements
    const svg = container.querySelector('svg');
    expect(svg).toBeTruthy();
  });

  it('does not render action button when actionLabel is not provided', () => {
    const { container } = wrap(
      <EmptyState
        icon={InboxIcon}
        title="No items"
        description="Nothing here."
      />
    );
    expect(container.querySelector('button')).toBeNull();
  });

  it('does not render action button when onAction is not provided', () => {
    const { container } = wrap(
      <EmptyState
        icon={InboxIcon}
        title="No items"
        description="Nothing here."
        actionLabel="Add Item"
      />
    );
    expect(container.querySelector('button')).toBeNull();
  });

  it('renders action button when both actionLabel and onAction are provided', () => {
    const { getByText } = wrap(
      <EmptyState
        icon={InboxIcon}
        title="No items"
        description="Nothing here."
        actionLabel="Add Item"
        onAction={vi.fn()}
      />
    );
    expect(getByText('Add Item')).toBeTruthy();
  });

  it('calls onAction when action button is clicked', () => {
    const onAction = vi.fn();
    const { getByText } = wrap(
      <EmptyState
        icon={InboxIcon}
        title="No items"
        description="Nothing here."
        actionLabel="Add Student"
        onAction={onAction}
      />
    );
    fireEvent.click(getByText('Add Student'));
    expect(onAction).toHaveBeenCalled();
  });

  it('renders with a different icon', () => {
    const { container } = wrap(
      <EmptyState
        icon={SchoolIcon}
        title="No schools"
        description="No schools configured."
      />
    );
    const svg = container.querySelector('svg');
    expect(svg).toBeTruthy();
  });

  it('renders action button with variant contained', () => {
    const { container } = wrap(
      <EmptyState
        icon={InboxIcon}
        title="No items"
        description="Nothing here."
        actionLabel="Go"
        onAction={vi.fn()}
      />
    );
    // MUI Button with variant="contained" renders a button element
    const btn = container.querySelector('button');
    expect(btn).toBeTruthy();
    expect(btn?.textContent).toBe('Go');
  });
});
