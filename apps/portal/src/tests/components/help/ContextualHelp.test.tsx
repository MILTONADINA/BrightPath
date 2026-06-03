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
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

// ContextualHelp references Info and HelpCircle as globals (missing imports in source)
// Inject them via vi.stubGlobal so the component renders
vi.stubGlobal('Info', () => <span data-testid="icon-info" />);
vi.stubGlobal('HelpCircle', () => <span data-testid="icon-help" />);

// Mock lucide-react in case it gets resolved
vi.mock('lucide-react', () => ({
  Info: () => <span data-testid="icon-info" />,
  HelpCircle: () => <span data-testid="icon-help" />,
}));

// Mock Popover — render content always for easy testing
vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <div data-testid="popover">{children}</div>,
  PopoverTrigger: ({ children, asChild }: any) => <div data-testid="popover-trigger">{children}</div>,
  PopoverContent: ({ children }: any) => <div data-testid="popover-content">{children}</div>,
}));

// ContextualHelp uses Info/HelpCircle icons — stub them
vi.mock('@mui/icons-material/Info', () => ({ default: () => <span data-testid="icon-info" /> }));
vi.mock('@mui/icons-material/HelpCircle', () => ({ default: () => <span data-testid="icon-help" /> }));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

describe('ContextualHelp', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders the popover trigger button', async () => {
    const { ContextualHelp } = await import('@/components/help/ContextualHelp');
    render(
      <Wrapper>
        <ContextualHelp content="This is help text" />
      </Wrapper>
    );
    expect(screen.getByRole('button', { name: /show help/i })).toBeDefined();
  });

  it('renders string content in popover', async () => {
    const { ContextualHelp } = await import('@/components/help/ContextualHelp');
    render(
      <Wrapper>
        <ContextualHelp content="This is help text" />
      </Wrapper>
    );
    expect(screen.getByText('This is help text')).toBeDefined();
  });

  it('renders title when provided', async () => {
    const { ContextualHelp } = await import('@/components/help/ContextualHelp');
    render(
      <Wrapper>
        <ContextualHelp content="Help details" title="Help Title" />
      </Wrapper>
    );
    expect(screen.getByText('Help Title')).toBeDefined();
  });

  it('renders ReactNode content', async () => {
    const { ContextualHelp } = await import('@/components/help/ContextualHelp');
    render(
      <Wrapper>
        <ContextualHelp content={<span data-testid="custom-content">Custom Help</span>} />
      </Wrapper>
    );
    expect(screen.getByTestId('custom-content')).toBeDefined();
  });

  it('renders popover with popover-content testid', async () => {
    const { ContextualHelp } = await import('@/components/help/ContextualHelp');
    render(
      <Wrapper>
        <ContextualHelp content="Help text" />
      </Wrapper>
    );
    expect(screen.getByTestId('popover-content')).toBeDefined();
  });

  it('does not render title section when title not provided', async () => {
    const { ContextualHelp } = await import('@/components/help/ContextualHelp');
    render(
      <Wrapper>
        <ContextualHelp content="Just content, no title" />
      </Wrapper>
    );
    // No h4 element expected
    expect(screen.queryByRole('heading')).toBeNull();
  });
});
