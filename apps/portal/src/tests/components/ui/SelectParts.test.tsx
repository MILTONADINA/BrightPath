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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import {
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
} from '@/components/ui/SelectParts';
import { Select } from '@/components/ui/SelectContext';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

// Provide context for sub-components that use useContext(SelectContext)
function withContext(ui: React.ReactElement) {
  return wrap(
    <Select value="" onValueChange={vi.fn()}>
      {ui}
    </Select>
  );
}

describe('SelectGroup', () => {
  it('renders children', () => {
    wrap(<SelectGroup><span>group-child</span></SelectGroup>);
    expect(screen.getByText('group-child')).toBeTruthy();
  });
});

describe('SelectValue', () => {
  it('renders nothing itself but publishes its placeholder to the trigger', () => {
    withContext(<SelectTrigger><SelectValue placeholder="Choose..." /></SelectTrigger>);
    expect(screen.getByRole('combobox')).toHaveTextContent('Choose...');
  });
});

describe('SelectTrigger', () => {
  it('renders children', () => {
    withContext(<SelectTrigger><span>trigger</span></SelectTrigger>);
    expect(screen.getByText('trigger')).toBeTruthy();
  });

  it('has displayName', () => {
    expect(SelectTrigger.displayName).toBe('SelectTrigger');
  });
});

describe('SelectContent', () => {
  it('renders children', () => {
    withContext(<SelectContent><span>content-child</span></SelectContent>);
    expect(screen.getByText('content-child')).toBeTruthy();
  });

  it('has displayName', () => {
    expect(SelectContent.displayName).toBe('SelectContent');
  });
});

describe('SelectLabel', () => {
  it('renders label text', () => {
    wrap(<SelectLabel>My Label</SelectLabel>);
    expect(screen.getByText('My Label')).toBeTruthy();
  });

  it('has displayName', () => {
    expect(SelectLabel.displayName).toBe('SelectLabel');
  });
});

describe('SelectItem', () => {
  it('renders nothing itself but registers an option the opened select lists', async () => {
    withContext(
      <>
        <SelectTrigger><SelectValue placeholder="Pick" /></SelectTrigger>
        <SelectItem value="opt1">Option 1</SelectItem>
      </>
    );
    expect(screen.queryByText('Option 1')).toBeNull();
    fireEvent.mouseDown(screen.getByRole('combobox'));
    expect(await screen.findByRole('option', { name: 'Option 1' })).toBeInTheDocument();
  });

  it('has displayName', () => {
    expect(SelectItem.displayName).toBe('SelectItem');
  });
});

describe('SelectSeparator', () => {
  it('renders a divider', () => {
    const { container } = wrap(<SelectSeparator />);
    expect(container.querySelector('hr')).toBeTruthy();
  });

  it('has displayName', () => {
    expect(SelectSeparator.displayName).toBe('SelectSeparator');
  });
});

describe('Scroll stubs', () => {
  it('SelectScrollUpButton renders null', () => {
    const { container } = wrap(<SelectScrollUpButton />);
    expect(container.firstChild).toBeNull();
  });

  it('SelectScrollDownButton renders null', () => {
    const { container } = wrap(<SelectScrollDownButton />);
    expect(container.firstChild).toBeNull();
  });
});
