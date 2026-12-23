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

const Options = () => (
  <>
    <SelectItem value="option1">First option</SelectItem>
    <SelectItem value="option2">Second option</SelectItem>
  </>
);

async function choose(label: string) {
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(await screen.findByRole('option', { name: label }));
}

describe('SelectContext', () => {
  it('exports a SelectContext whose default value is empty and inert', () => {
    let fallback: React.ContextType<typeof SelectContext> | undefined;
    const Consumer = () => {
      fallback = React.useContext(SelectContext);
      return null;
    };
    render(<Consumer />);
    expect(fallback?.value).toBe('');
    expect(fallback?.items).toEqual([]);
    expect(fallback?.placeholder).toBe('');
  });

  it('renders Select as a combobox and hides its child render pass', () => {
    wrap(<Select onValueChange={vi.fn()}><div>child</div></Select>);
    expect(screen.getByRole('combobox')).toBeInTheDocument();
    expect(screen.getByText('child')).not.toBeVisible();
  });

  it('renders with defaultValue: shows its label and changes internally without a value prop', async () => {
    const onValueChange = vi.fn();
    wrap(<Select defaultValue="option1" onValueChange={onValueChange}><Options /></Select>);
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveTextContent('First option'));
    await choose('Second option');
    expect(onValueChange).toHaveBeenCalledWith('option2');
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveTextContent('Second option'));
  });

  it('renders with controlled value: shows its label and keeps it until the parent changes it', async () => {
    const onValueChange = vi.fn();
    wrap(<Select value="option1" onValueChange={onValueChange}><Options /></Select>);
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveTextContent('First option'));
    await choose('Second option');
    expect(onValueChange).toHaveBeenCalledWith('option2');
    expect(screen.getByRole('combobox')).toHaveTextContent('First option');
  });

  it('renders as disabled: the combobox is aria-disabled and does not open', () => {
    wrap(<Select disabled onValueChange={vi.fn()}><Options /></Select>);
    const combobox = screen.getByRole('combobox');
    expect(combobox).toHaveAttribute('aria-disabled', 'true');
    fireEvent.mouseDown(combobox);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('calls onValueChange with the chosen item value when value changes', async () => {
    const onValueChange = vi.fn();
    wrap(<Select value="" onValueChange={onValueChange}><Options /></Select>);
    await choose('First option');
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith('option1');
  });

  it('renders with className on the form control', () => {
    const { container } = wrap(
      <Select className="my-select" onValueChange={vi.fn()}><div /></Select>
    );
    expect(container.querySelector('.MuiFormControl-root')).toHaveClass('my-select');
  });

  it('shows placeholder text when no value', () => {
    wrap(<Select value="" onValueChange={vi.fn()}><div /></Select>);
    expect(screen.getByRole('combobox')).toHaveTextContent('Select\u2026');
  });
});

describe('Select context value', () => {
  it('provides context to children', () => {
    let contextValue: React.ContextType<typeof SelectContext> | undefined;
    const Consumer = () => {
      contextValue = React.useContext(SelectContext);
      return <div>consumer</div>;
    };
    wrap(
      <Select value="test" onValueChange={vi.fn()}>
        <Consumer />
      </Select>
    );
    expect(contextValue?.value).toBe('test');
    expect(typeof contextValue?.onValueChange).toBe('function');
    expect(typeof contextValue?.registerItem).toBe('function');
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
