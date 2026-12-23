import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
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

import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
} from '@/components/ui/select';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Select', () => {
  it('shows the placeholder in the combobox and selecting an option reports its value and shows its label', () => {
    const onValueChange = vi.fn();
    wrap(
      <Select onValueChange={onValueChange}>
        <SelectTrigger><SelectValue placeholder="Pick one" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Option A</SelectItem>
          <SelectItem value="b">Option B</SelectItem>
        </SelectContent>
      </Select>
    );
    const combo = screen.getByRole('combobox');
    expect(combo).toHaveTextContent('Pick one');
    fireEvent.mouseDown(combo);
    const listbox = screen.getByRole('listbox');
    expect(within(listbox).getAllByRole('option').map((o) => o.textContent)).toEqual(['Option A', 'Option B']);
    fireEvent.click(within(listbox).getByRole('option', { name: 'Option B' }));
    expect(onValueChange).toHaveBeenCalledWith('b');
    expect(screen.getByRole('combobox')).toHaveTextContent('Option B');
  });

  it('shows the label of a controlled value', () => {
    wrap(
      <Select value="a" onValueChange={vi.fn()}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Alpha</SelectItem>
        </SelectContent>
      </Select>
    );
    expect(screen.getByRole('combobox')).toHaveTextContent('Alpha');
  });

  it('shows the label of defaultValue when uncontrolled', () => {
    wrap(
      <Select defaultValue="b">
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="b">Bravo</SelectItem>
        </SelectContent>
      </Select>
    );
    expect(screen.getByRole('combobox')).toHaveTextContent('Bravo');
  });

  it('is disabled when disabled=true and does not open', () => {
    wrap(
      <Select disabled={true}>
        <SelectTrigger><SelectValue placeholder="Disabled" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="a">A</SelectItem>
        </SelectContent>
      </Select>
    );
    const combo = screen.getByRole('combobox');
    expect(combo).toHaveAttribute('aria-disabled', 'true');
    fireEvent.mouseDown(combo);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});

describe('SelectGroup', () => {
  it('renders grouped items as ordinary options', () => {
    wrap(
      <Select>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="g1">Group Item</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    );
    fireEvent.mouseDown(screen.getByRole('combobox'));
    expect(screen.getByRole('option', { name: 'Group Item' })).toBeInTheDocument();
  });
});

describe('SelectSeparator', () => {
  it('keeps both items on either side of the separator selectable', () => {
    wrap(
      <Select>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="a">A</SelectItem>
          <SelectSeparator />
          <SelectItem value="b">B</SelectItem>
        </SelectContent>
      </Select>
    );
    fireEvent.mouseDown(screen.getByRole('combobox'));
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['A', 'B']);
  });
});

describe('SelectScrollUpButton / SelectScrollDownButton', () => {
  it('renders null (scroll stubs)', () => {
    const { container } = wrap(
      <div>
        <SelectScrollUpButton />
        <SelectScrollDownButton />
      </div>
    );
    expect(container.innerHTML).toBe('<div></div>');
  });
});
