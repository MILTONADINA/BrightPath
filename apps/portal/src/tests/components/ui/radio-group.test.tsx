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

import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('RadioGroup', () => {
  it('renders a radiogroup whose labelled radios start unchecked without a value', () => {
    wrap(
      <RadioGroup aria-label="Choice">
        <RadioGroupItem value="a" label="Option A" />
        <RadioGroupItem value="b" label="Option B" />
      </RadioGroup>
    );
    expect(screen.getByRole('radiogroup', { name: 'Choice' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Option A' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Option B' })).not.toBeChecked();
  });

  it('renders radio items', () => {
    wrap(
      <RadioGroup>
        <RadioGroupItem value="a" label="Option A" />
        <RadioGroupItem value="b" label="Option B" />
      </RadioGroup>
    );
    expect(screen.getByText('Option A')).toBeTruthy();
    expect(screen.getByText('Option B')).toBeTruthy();
  });

  it('calls onValueChange when item selected', () => {
    const onValueChange = vi.fn();
    wrap(
      <RadioGroup onValueChange={onValueChange}>
        <RadioGroupItem value="x" label="X" />
        <RadioGroupItem value="y" label="Y" />
      </RadioGroup>
    );
    const radios = document.querySelectorAll('input[type="radio"]');
    fireEvent.click(radios[0]);
    expect(onValueChange).toHaveBeenCalledWith('x');
  });

  it('renders with controlled value', () => {
    const { container } = wrap(
      <RadioGroup value="a">
        <RadioGroupItem value="a" label="A" />
        <RadioGroupItem value="b" label="B" />
      </RadioGroup>
    );
    const radios = container.querySelectorAll('input[type="radio"]');
    expect((radios[0] as HTMLInputElement).checked).toBe(true);
  });

  it('checks the defaultValue item when uncontrolled', () => {
    wrap(
      <RadioGroup defaultValue="b">
        <RadioGroupItem value="a" label="A" />
        <RadioGroupItem value="b" label="B" />
      </RadioGroup>
    );
    expect(screen.getByRole('radio', { name: 'B' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'A' })).not.toBeChecked();
  });

  it('applies className to the radiogroup element', () => {
    wrap(<RadioGroup className="my-group"><RadioGroupItem value="a" /></RadioGroup>);
    expect(screen.getByRole('radiogroup')).toHaveClass('my-group');
  });
});

describe('RadioGroupItem', () => {
  it('renders without label as a radio button', () => {
    const { container } = wrap(<RadioGroup><RadioGroupItem value="test" /></RadioGroup>);
    const radio = container.querySelector('input[type="radio"]');
    expect(radio).toBeTruthy();
  });

  it('renders with label via FormControlLabel', () => {
    wrap(<RadioGroup><RadioGroupItem value="opt" label="Option" /></RadioGroup>);
    expect(screen.getByText('Option')).toBeTruthy();
  });

  it('is disabled when disabled prop is true', () => {
    const { container } = wrap(
      <RadioGroup>
        <RadioGroupItem value="d" label="Disabled" disabled />
      </RadioGroup>
    );
    const radio = container.querySelector('input[type="radio"]') as HTMLInputElement;
    expect(radio.disabled).toBe(true);
  });
});
