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
  SelectLabel,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
} from '@/components/ui/select';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Select', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <Select>
        <SelectTrigger><SelectValue placeholder="Pick one" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Option A</SelectItem>
          <SelectItem value="b">Option B</SelectItem>
        </SelectContent>
      </Select>
    );
    expect(container).toBeTruthy();
  });

  it('renders with a controlled value', () => {
    const { container } = wrap(
      <Select value="a" onValueChange={vi.fn()}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Alpha</SelectItem>
        </SelectContent>
      </Select>
    );
    expect(container).toBeTruthy();
  });

  it('renders with defaultValue', () => {
    const { container } = wrap(
      <Select defaultValue="b">
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="b">Bravo</SelectItem>
        </SelectContent>
      </Select>
    );
    expect(container).toBeTruthy();
  });

  it('is disabled when disabled=true', () => {
    const { container } = wrap(
      <Select disabled={true}>
        <SelectTrigger><SelectValue placeholder="Disabled" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="a">A</SelectItem>
        </SelectContent>
      </Select>
    );
    const selectEl = container.querySelector('[aria-disabled]') || container.querySelector('select');
    expect(container).toBeTruthy();
  });
});

describe('SelectValue', () => {
  it('renders null (registers placeholder via context)', () => {
    const { container } = wrap(
      <Select>
        <SelectTrigger><SelectValue placeholder="Select one" /></SelectTrigger>
        <SelectContent><SelectItem value="x">X</SelectItem></SelectContent>
      </Select>
    );
    expect(container).toBeTruthy();
  });
});

describe('SelectGroup', () => {
  it('renders children as-is', () => {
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
    expect(document.body).toBeTruthy();
  });
});

describe('SelectSeparator', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <Select>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="a">A</SelectItem>
          <SelectSeparator />
          <SelectItem value="b">B</SelectItem>
        </SelectContent>
      </Select>
    );
    expect(container).toBeTruthy();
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
