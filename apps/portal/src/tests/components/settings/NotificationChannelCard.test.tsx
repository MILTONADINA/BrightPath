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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: (props: any) => <hr data-testid="separator" {...props} />,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, ...props }: any) => (
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      data-testid="switch"
      {...props}
    />
  ),
}));

import { NotificationChannelCard } from '@/components/settings/NotificationChannelCard';

// Mock MUI icon
const MockIcon = () => <svg data-testid="channel-icon" />;

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockItems = [
  {
    key: 'item1',
    label: 'Email Alerts',
    description: 'Get email alerts',
    checked: true,
    onChange: vi.fn(),
  },
  {
    key: 'item2',
    label: 'SMS Alerts',
    description: 'Get SMS alerts',
    checked: false,
    onChange: vi.fn(),
  },
];

describe('NotificationChannelCard', () => {
  it('renders the card', () => {
    wrap(<NotificationChannelCard title="Email" icon={MockIcon as any} items={mockItems} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows the card title', () => {
    wrap(<NotificationChannelCard title="Email Notifications" icon={MockIcon as any} items={mockItems} />);
    expect(screen.getByText('Email Notifications')).toBeTruthy();
  });

  it('renders the icon', () => {
    wrap(<NotificationChannelCard title="Email" icon={MockIcon as any} items={mockItems} />);
    expect(screen.getByTestId('channel-icon')).toBeTruthy();
  });

  it('renders all item labels', () => {
    wrap(<NotificationChannelCard title="Email" icon={MockIcon as any} items={mockItems} />);
    expect(screen.getByText('Email Alerts')).toBeTruthy();
    expect(screen.getByText('SMS Alerts')).toBeTruthy();
  });

  it('renders all item descriptions', () => {
    wrap(<NotificationChannelCard title="Email" icon={MockIcon as any} items={mockItems} />);
    expect(screen.getByText('Get email alerts')).toBeTruthy();
    expect(screen.getByText('Get SMS alerts')).toBeTruthy();
  });

  it('renders switches for each item', () => {
    wrap(<NotificationChannelCard title="Email" icon={MockIcon as any} items={mockItems} />);
    const switches = screen.getAllByTestId('switch');
    expect(switches.length).toBe(2);
  });

  it('reflects checked state on switches', () => {
    wrap(<NotificationChannelCard title="Email" icon={MockIcon as any} items={mockItems} />);
    const switches = screen.getAllByTestId('switch') as HTMLInputElement[];
    expect(switches[0].checked).toBe(true);
    expect(switches[1].checked).toBe(false);
  });

  it('calls onChange when switch is toggled', () => {
    const onChange = vi.fn();
    const items = [{ key: 'k1', label: 'Test', description: 'Test desc', checked: false, onChange }];
    wrap(<NotificationChannelCard title="Test" icon={MockIcon as any} items={items} />);
    const sw = screen.getByTestId('switch') as HTMLInputElement;
    fireEvent.click(sw);
    expect(onChange).toHaveBeenCalled();
  });

  it('renders separator between items', () => {
    wrap(<NotificationChannelCard title="Email" icon={MockIcon as any} items={mockItems} />);
    expect(screen.getAllByTestId('separator').length).toBeGreaterThan(0);
  });

  it('renders a single item without separator', () => {
    const singleItem = [mockItems[0]];
    wrap(<NotificationChannelCard title="Email" icon={MockIcon as any} items={singleItem} />);
    expect(screen.queryByTestId('separator')).toBeNull();
  });

  it('renders with responsive prop', () => {
    wrap(<NotificationChannelCard title="Email" icon={MockIcon as any} items={mockItems} responsive />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders empty items list without error', () => {
    wrap(<NotificationChannelCard title="Email" icon={MockIcon as any} items={[]} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows card header', () => {
    wrap(<NotificationChannelCard title="Email" icon={MockIcon as any} items={mockItems} />);
    expect(screen.getByTestId('card-header')).toBeTruthy();
  });

  it('shows card content', () => {
    wrap(<NotificationChannelCard title="Email" icon={MockIcon as any} items={mockItems} />);
    expect(screen.getByTestId('card-content')).toBeTruthy();
  });

  it('renders three items correctly', () => {
    const threeItems = [
      ...mockItems,
      { key: 'item3', label: 'Push Alerts', description: 'Push desc', checked: true, onChange: vi.fn() },
    ];
    wrap(<NotificationChannelCard title="All" icon={MockIcon as any} items={threeItems} />);
    expect(screen.getAllByTestId('switch').length).toBe(3);
  });
});
