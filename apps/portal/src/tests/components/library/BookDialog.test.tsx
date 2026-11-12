import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' },
    isLoading: false,
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const mutateAsyncMock = vi.fn().mockResolvedValue({});
vi.mock('@/hooks/useLibrary', () => ({
  useAddBook: () => ({
    mutateAsync: mutateAsyncMock,
    isPending: false,
  }),
}));

vi.mock('@/components/library/bookSchema', () => ({
  bookSchema: {
    parse: vi.fn(),
    safeParse: vi.fn(),
  },
  BOOK_CATEGORIES: ['Fiction', 'Non-Fiction', 'Science', 'Mathematics', 'History'],
}), { virtual: true });

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} type={type || 'button'} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, type, 'data-testid': testId, ...props }: any) => (
    <input
      data-testid={testId || `input-${id}`}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      id={id}
      type={type || 'text'}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, 'data-testid': testId, rows, ...props }: any) => (
    <textarea data-testid={testId || 'textarea'} value={value} onChange={onChange} placeholder={placeholder} rows={rows} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, defaultValue }: any) => (
    <div data-testid="select">{children}</div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children, 'data-testid': testId, ...props }: any) => <div data-testid={testId || 'select-trigger'} {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div data-testid="form">{children}</div>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormField: ({ render, name }: any) => render({ field: { value: '', onChange: vi.fn(), name } }),
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormMessage: () => null,
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>
);

describe('AddBookDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when open=false', async () => {
    const { AddBookDialog } = await import('@/components/library/BookDialog');
    const { container } = render(<Wrapper><AddBookDialog open={false} onOpenChange={vi.fn()} /></Wrapper>);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', async () => {
    const { AddBookDialog } = await import('@/components/library/BookDialog');
    render(<Wrapper><AddBookDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByTestId('dialog')).toBeDefined();
  });

  it('renders Add New Book title', async () => {
    const { AddBookDialog } = await import('@/components/library/BookDialog');
    render(<Wrapper><AddBookDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Add New Book')).toBeDefined();
  });

  it('renders dialog description', async () => {
    const { AddBookDialog } = await import('@/components/library/BookDialog');
    render(<Wrapper><AddBookDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText(/Add a new book to the library inventory/i)).toBeDefined();
  });

  it('renders form fields for book title', async () => {
    const { AddBookDialog } = await import('@/components/library/BookDialog');
    render(<Wrapper><AddBookDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Book Title')).toBeDefined();
  });

  it('renders Cancel button', async () => {
    const { AddBookDialog } = await import('@/components/library/BookDialog');
    render(<Wrapper><AddBookDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Cancel')).toBeDefined();
  });

  it('renders Add Book submit button', async () => {
    const { AddBookDialog } = await import('@/components/library/BookDialog');
    render(<Wrapper><AddBookDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Add Book')).toBeDefined();
  });

  it('calls onOpenChange(false) when Cancel clicked', async () => {
    const { AddBookDialog } = await import('@/components/library/BookDialog');
    const onOpenChange = vi.fn();
    render(<Wrapper><AddBookDialog open={true} onOpenChange={onOpenChange} /></Wrapper>);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders Author label', async () => {
    const { AddBookDialog } = await import('@/components/library/BookDialog');
    render(<Wrapper><AddBookDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Author')).toBeDefined();
  });

  it('renders Category label', async () => {
    const { AddBookDialog } = await import('@/components/library/BookDialog');
    render(<Wrapper><AddBookDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Category')).toBeDefined();
  });

  it('maps form values to the CreateBookDto shape and sends no non-whitelisted keys', async () => {
    // Drive onSubmit directly with the transformed (post-zod) values so we can
    // assert the exact payload posted to the backend, independent of RHF wiring.
    vi.resetModules();
    let capturedOnSubmit: ((values: unknown) => unknown) | undefined;
    vi.doMock('react-hook-form', () => ({
      useForm: () => ({
        control: {},
        handleSubmit: (fn: (values: unknown) => unknown) => {
          capturedOnSubmit = fn;
          return (e?: { preventDefault?: () => void }) => {
            e?.preventDefault?.();
          };
        },
        reset: vi.fn(),
        formState: { errors: {} },
      }),
    }));

    const { AddBookDialog } = await import('@/components/library/BookDialog');
    render(<Wrapper><AddBookDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);

    expect(capturedOnSubmit).toBeDefined();
    await capturedOnSubmit!({
      title: 'Algorithms',
      author: 'CLRS',
      isbn: '978-0-262-03384-8',
      category: 'Textbook',
      publisher: 'MIT Press',
      publication_year: 2009,
      price: 49.99,
      location: 'A-12',
      description: 'A classic.',
    });

    expect(mutateAsyncMock).toHaveBeenCalledTimes(1);
    const payload = mutateAsyncMock.mock.calls[0][0] as Record<string, unknown>;

    // Whitelisted DTO keys are present and renamed correctly.
    expect(payload).toMatchObject({
      title: 'Algorithms',
      author: 'CLRS',
      isbn: '978-0-262-03384-8',
      category: 'Textbook',
      publisher: 'MIT Press',
      publication_year: 2009,
      shelf_location: 'A-12',
      purchase_price: '49.99',
      notes: 'A classic.',
    });
    // FR-008: a title create carries no copy counters.
    expect(payload).not.toHaveProperty('total_copies');
    expect(payload).not.toHaveProperty('available_copies');

    // INV-MONEY-002: CreateBookDto.purchase_price is guarded by @IsExactMoney,
    // which rejects a JSON number outright — POST /library/books 400s if this
    // mapper ever hands the transport a float again.
    expect(typeof payload.purchase_price).toBe('string');

    // None of the keys the forbidNonWhitelisted ValidationPipe would reject.
    for (const forbidden of ['school_id', 'created_by', 'price', 'location', 'description']) {
      expect(payload).not.toHaveProperty(forbidden);
    }

    vi.doUnmock('react-hook-form');
    vi.resetModules();
  });

  it('sends purchase_price as the exact decimal string the user typed', async () => {
    // The real (post-zod) shape: bookSchema keeps the typed digits as a string,
    // and they must reach the request body unchanged — no float round-trip.
    vi.resetModules();
    mutateAsyncMock.mockClear();
    let capturedOnSubmit: ((values: unknown) => unknown) | undefined;
    vi.doMock('react-hook-form', () => ({
      useForm: () => ({
        control: {},
        handleSubmit: (fn: (values: unknown) => unknown) => {
          capturedOnSubmit = fn;
          return (e?: { preventDefault?: () => void }) => {
            e?.preventDefault?.();
          };
        },
        reset: vi.fn(),
        formState: { errors: {} },
      }),
    }));

    const { AddBookDialog } = await import('@/components/library/BookDialog');
    render(<Wrapper><AddBookDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);

    await capturedOnSubmit!({
      title: 'Discrete Maths',
      author: 'Rosen',
      category: 'Textbook',
      price: '1234.05',
    });

    const payload = mutateAsyncMock.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.purchase_price).toBe('1234.05');
    expect(typeof payload.purchase_price).toBe('string');

    vi.doUnmock('react-hook-form');
    vi.resetModules();
  });

  it('omits purchase_price entirely when the price field is left blank', async () => {
    // '' is not skipped by @IsOptional() — sending it would 400 the create.
    vi.resetModules();
    mutateAsyncMock.mockClear();
    let capturedOnSubmit: ((values: unknown) => unknown) | undefined;
    vi.doMock('react-hook-form', () => ({
      useForm: () => ({
        control: {},
        handleSubmit: (fn: (values: unknown) => unknown) => {
          capturedOnSubmit = fn;
          return (e?: { preventDefault?: () => void }) => {
            e?.preventDefault?.();
          };
        },
        reset: vi.fn(),
        formState: { errors: {} },
      }),
    }));

    const { AddBookDialog } = await import('@/components/library/BookDialog');
    render(<Wrapper><AddBookDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);

    await capturedOnSubmit!({
      title: 'Untitled',
      author: 'Anon',
      category: 'Fiction',
      price: '',
    });

    const payload = mutateAsyncMock.mock.calls[0][0] as Record<string, unknown>;
    expect(payload.purchase_price).toBeUndefined();

    vi.doUnmock('react-hook-form');
    vi.resetModules();
  });
});
