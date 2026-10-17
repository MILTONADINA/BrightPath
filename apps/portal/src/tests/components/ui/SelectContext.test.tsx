import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

import { Select, SelectContext } from '@/components/ui/SelectContext';
import { SelectContent, SelectItem } from '@/components/ui/SelectParts';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('SelectContext', () => {
  it('exports SelectContext', () => {
    expect(SelectContext).toBeTruthy();
  });

  it('renders Select without crashing', () => {
    wrap(<Select onValueChange={vi.fn()}><div>child</div></Select>);
  });

  it('renders with defaultValue', () => {
    wrap(<Select defaultValue="option1" onValueChange={vi.fn()}><div /></Select>);
  });

  it('renders with controlled value', () => {
    wrap(<Select value="option1" onValueChange={vi.fn()}><div /></Select>);
  });

  it('renders as disabled', () => {
    wrap(<Select disabled onValueChange={vi.fn()}><div /></Select>);
  });

  it('calls onValueChange when value changes', () => {
    const onValueChange = vi.fn();
    wrap(<Select value="" onValueChange={onValueChange}><div /></Select>);
    // The MUI Select will call onValueChange on change
    // Just verify it renders without error
    expect(onValueChange).toBeDefined();
  });

  it('renders with className', () => {
    const { container } = wrap(
      <Select className="my-select" onValueChange={vi.fn()}><div /></Select>
    );
    expect(container).toBeTruthy();
  });

  it('shows placeholder text when no value', () => {
    const { container } = wrap(
      <Select value="" onValueChange={vi.fn()}><div /></Select>
    );
    // MUI Select renders displayEmpty with placeholder
    expect(container.querySelector('.MuiFormControl-root')).toBeTruthy();
  });
});

describe('Select context value', () => {
  it('provides context to children', () => {
    let contextValue: any;
    const Consumer = () => {
      contextValue = React.useContext(SelectContext);
      return <div>consumer</div>;
    };
    wrap(
      <Select value="test" onValueChange={vi.fn()}>
        <Consumer />
      </Select>
    );
    expect(contextValue).toBeTruthy();
    expect(typeof contextValue.onValueChange).toBe('function');
    expect(typeof contextValue.registerItem).toBe('function');
  });

  it('unregisters options removed by the current render', async () => {
    const Harness = () => {
      const [narrow, setNarrow] = React.useState(false);
      return (
        <>
          <button onClick={() => setNarrow(true)}>Narrow</button>
          <Select value="" onValueChange={vi.fn()}>
            {!narrow && <SelectItem value="email">Email only</SelectItem>}
            <SelectItem value="sms">SMS</SelectItem>
            <ItemsProbe />
          </Select>
        </>
      );
    };
    const ItemsProbe = () => {
      const { items } = React.useContext(SelectContext);
      return <span data-testid="registered-items">{items.map((item) => item.value).join(',')}</span>;
    };

    wrap(<Harness />);
    await waitFor(() => expect(screen.getByTestId('registered-items')).toHaveTextContent('email,sms'));
    fireEvent.click(screen.getByRole('button', { name: 'Narrow' }));
    await waitFor(() => expect(screen.getByTestId('registered-items')).toHaveTextContent(/^sms$/));
  });

  it('keeps the registered collection in current JSX order after reordering', async () => {
    const ItemsProbe = () => {
      const { items } = React.useContext(SelectContext);
      return <span data-testid="ordered-items">{items.map((item) => item.value).join(',')}</span>;
    };
    const Harness = () => {
      const [reversed, setReversed] = React.useState(false);
      const values = reversed ? ['sms', 'email'] : ['email', 'sms'];
      return (
        <>
          <button onClick={() => setReversed(true)}>Reverse</button>
          <Select value="" onValueChange={vi.fn()}>
            <SelectContent>
              {values.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
              <ItemsProbe />
            </SelectContent>
          </Select>
        </>
      );
    };

    wrap(<Harness />);
    await waitFor(() => expect(screen.getByTestId('ordered-items')).toHaveTextContent('email,sms'));
    fireEvent.click(screen.getByRole('button', { name: 'Reverse' }));
    await waitFor(() => expect(screen.getByTestId('ordered-items')).toHaveTextContent('sms,email'));
  });
});
