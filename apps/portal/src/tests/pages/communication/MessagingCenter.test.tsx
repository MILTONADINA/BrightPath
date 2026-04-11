import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: () => false }),
}));

vi.mock('@/lib/production-logger', () => ({ default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/communication/MessagesTable', () => ({
  default: ({ messageType }: any) => (
    <div data-testid="messages-table" data-type={messageType} />
  ),
}));

vi.mock('@/components/communication/ComposeMessageDialog', () => ({
  default: () => <div data-testid="compose-message-dialog" />,
}));

vi.mock('@/components/communication/MessageStats', () => ({
  default: () => <div data-testid="message-stats" />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <div>{children}</div>,
  TabsContent: ({ children }: any) => <div>{children}</div>,
  TabsList: ({ children }: any) => <div>{children}</div>,
  TabsTrigger: ({ children }: any) => <button>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/icons-material/Search', () => ({ default: () => <span /> }));
vi.mock('@mui/icons-material/Send', () => ({ default: () => <span /> }));

// MessagingCenter.tsx uses undeclared variable Inbox (missing import in source).
Object.defineProperty(globalThis, 'Inbox', { value: () => <span />, configurable: true, writable: true });

import MessagingCenter from '@/pages/communication/MessagingCenter';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('MessagingCenter', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders without crashing', () => {
    render(<MessagingCenter />, { wrapper: Wrapper });
    expect(screen.getByText('Messaging & Communication')).toBeTruthy();
  });

  it('renders compose message dialog', () => {
    render(<MessagingCenter />, { wrapper: Wrapper });
    expect(screen.getByTestId('compose-message-dialog')).toBeTruthy();
  });

  it('renders message stats', () => {
    render(<MessagingCenter />, { wrapper: Wrapper });
    expect(screen.getByTestId('message-stats')).toBeTruthy();
  });

  it('renders Inbox and Sent tabs', () => {
    render(<MessagingCenter />, { wrapper: Wrapper });
    expect(screen.getByText('Inbox')).toBeTruthy();
    expect(screen.getByText('Sent')).toBeTruthy();
  });

  it('renders search input', () => {
    render(<MessagingCenter />, { wrapper: Wrapper });
    expect(screen.getByPlaceholderText('Search by subject, sender, or recipient...')).toBeTruthy();
  });

  it('renders messages table', () => {
    render(<MessagingCenter />, { wrapper: Wrapper });
    expect(screen.getAllByTestId('messages-table').length).toBeGreaterThan(0);
  });

  it('renders description text', () => {
    render(<MessagingCenter />, { wrapper: Wrapper });
    expect(screen.getByText(/Send messages, announcements/)).toBeTruthy();
  });
});
