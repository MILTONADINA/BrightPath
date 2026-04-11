import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/hooks/useMealsNaps', () => ({}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ ...props }: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

import { NapLogSection } from '@/pages/preprimary/NapLogSection';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockNapForm = {
  nap_start: '',
  nap_end: '',
  quality: '',
  notes: '',
};

const mockNapLogs = [
  { id: 'n1', start_time: '1:00 PM', end_time: '2:30 PM', quality: 'deep_sleep' },
];

describe('NapLogSection', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <NapLogSection napLogs={[]} napForm={mockNapForm} setNapForm={vi.fn()} onLogNap={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders Today\'s Naps heading', () => {
    const { getByText } = wrap(
      <NapLogSection napLogs={[]} napForm={mockNapForm} setNapForm={vi.fn()} onLogNap={vi.fn()} />
    );
    expect(getByText("Today's Naps")).toBeTruthy();
  });

  it('shows empty state when no nap logs', () => {
    const { getByText } = wrap(
      <NapLogSection napLogs={[]} napForm={mockNapForm} setNapForm={vi.fn()} onLogNap={vi.fn()} />
    );
    expect(getByText('No naps logged today')).toBeTruthy();
  });

  it('renders nap log when provided', () => {
    const { getByText } = wrap(
      <NapLogSection napLogs={mockNapLogs} napForm={mockNapForm} setNapForm={vi.fn()} onLogNap={vi.fn()} />
    );
    expect(getByText('1:00 PM - 2:30 PM')).toBeTruthy();
  });

  it('renders nap quality badge', () => {
    const { getAllByText } = wrap(
      <NapLogSection napLogs={mockNapLogs} napForm={mockNapForm} setNapForm={vi.fn()} onLogNap={vi.fn()} />
    );
    expect(getAllByText('Deep Sleep').length).toBeGreaterThan(0);
  });

  it('renders Log Nap form', () => {
    const { getAllByText, getByText } = wrap(
      <NapLogSection napLogs={[]} napForm={mockNapForm} setNapForm={vi.fn()} onLogNap={vi.fn()} />
    );
    expect(getAllByText('Log Nap').length).toBeGreaterThan(0);
    expect(getByText('Start Time')).toBeTruthy();
    expect(getByText('Sleep Quality')).toBeTruthy();
  });

  it('renders the Log Nap submit button', () => {
    const { getAllByTestId } = wrap(
      <NapLogSection napLogs={[]} napForm={mockNapForm} setNapForm={vi.fn()} onLogNap={vi.fn()} />
    );
    const buttons = getAllByTestId('button');
    expect(buttons.length).toBeGreaterThan(0);
  });
});
