import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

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

import { Form, FormField, FormItem, FormLabel, FormControl, FormDescription, FormMessage } from '@/components/ui/form';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

// Test harness component that provides react-hook-form context
function TestForm({ children }: { children: React.ReactNode }) {
  const methods = useForm({ defaultValues: { name: '' } });
  return <Form {...methods}>{children}</Form>;
}

function TestFormField() {
  const methods = useForm({ defaultValues: { name: '' } });
  return (
    <Form {...methods}>
      <FormField
        name="name"
        control={methods.control}
        render={({ field }) => (
          <FormItem>
            <FormLabel>Name</FormLabel>
            <FormControl>
              <input {...field} data-testid="name-input" />
            </FormControl>
            <FormDescription>Enter your name</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </Form>
  );
}

describe('Form', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<TestForm><div>Form content</div></TestForm>);
    expect(container).toBeTruthy();
  });

  it('renders children', () => {
    wrap(<TestForm><span data-testid="child">Child</span></TestForm>);
    expect(screen.getByTestId('child')).toBeTruthy();
  });
});

describe('FormField + FormItem + FormLabel + FormControl + FormDescription + FormMessage', () => {
  it('renders full form field structure', () => {
    wrap(<TestFormField />);
    expect(screen.getByTestId('name-input')).toBeTruthy();
  });

  it('renders FormLabel with correct text', () => {
    wrap(<TestFormField />);
    expect(screen.getByText('Name')).toBeTruthy();
  });

  it('renders FormDescription text', () => {
    wrap(<TestFormField />);
    expect(screen.getByText('Enter your name')).toBeTruthy();
  });

  it('FormMessage renders null when no error', () => {
    wrap(<TestFormField />);
    // No error message should appear
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('FormItem', () => {
  it('renders as MuiFormControl with children', () => {
    wrap(
      <TestForm>
        <FormField
          name="name"
          render={() => (
            <FormItem>
              <span data-testid="item-child">Item</span>
            </FormItem>
          )}
        />
      </TestForm>
    );
    expect(screen.getByTestId('item-child')).toBeTruthy();
  });
});

describe('FormMessage with error', () => {
  it('shows static children message when no field error', () => {
    // FormMessage renders children when there's no RHF error on the field
    function StaticMessageForm() {
      const methods = useForm({ defaultValues: { name: '' } });
      return (
        <Form {...methods}>
          <FormField
            name="name"
            control={methods.control}
            render={() => (
              <FormItem>
                <FormMessage>Static hint message</FormMessage>
              </FormItem>
            )}
          />
        </Form>
      );
    }
    wrap(<StaticMessageForm />);
    expect(screen.getByText('Static hint message')).toBeTruthy();
  });
});
