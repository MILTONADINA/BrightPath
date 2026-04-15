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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@mui/icons-material/Description', () => ({ default: () => <span>desc</span> }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button onClick={onClick} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: any) => <div data-testid="progress" data-value={value} />,
}));

import { MessageTemplates } from '@/components/teacher/messages/MessageTemplates';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('MessageTemplates', () => {
  it('renders without crashing', () => {
    wrap(<MessageTemplates channel="email" onSelect={vi.fn()} />);
    expect(screen.getByText('Quick Templates')).toBeTruthy();
  });

  it('shows template names for email channel', () => {
    wrap(<MessageTemplates channel="email" onSelect={vi.fn()} />);
    // email channel shows all templates (channel === 'email')
    expect(screen.getByText('Grade Release Notification')).toBeTruthy();
  });

  it('calls onSelect when template clicked', () => {
    const onSelect = vi.fn();
    wrap(<MessageTemplates channel="email" onSelect={onSelect} />);
    fireEvent.click(screen.getByText('Grade Release Notification'));
    expect(onSelect).toHaveBeenCalledWith('grade_release');
  });

  it('shows quota status card when quotaStatus provided', () => {
    const quotaStatus = {
      unlimited: false,
      current: 10,
      limit: 50,
      percentUsed: 20,
      available: 40,
      status: 'ok',
    };
    wrap(<MessageTemplates channel="sms" onSelect={vi.fn()} quotaStatus={quotaStatus} />);
    expect(screen.getByText('Quota Status')).toBeTruthy();
  });

  it('shows unlimited text when quota is unlimited', () => {
    const quotaStatus = {
      unlimited: true,
      current: 0,
      limit: 0,
      status: 'ok',
    };
    wrap(<MessageTemplates channel="email" onSelect={vi.fn()} quotaStatus={quotaStatus} />);
    expect(screen.getByText('Unlimited')).toBeTruthy();
  });

  it('shows used/limit numbers when quota is limited', () => {
    const quotaStatus = {
      unlimited: false,
      current: 10,
      limit: 50,
      percentUsed: 20,
      available: 40,
      status: 'ok',
    };
    wrap(<MessageTemplates channel="email" onSelect={vi.fn()} quotaStatus={quotaStatus} />);
    expect(screen.getByText('10 / 50')).toBeTruthy();
  });

  it('shows progress bar when quota limited', () => {
    const quotaStatus = { unlimited: false, current: 10, limit: 50, percentUsed: 20, available: 40, status: 'ok' };
    wrap(<MessageTemplates channel="email" onSelect={vi.fn()} quotaStatus={quotaStatus} />);
    expect(screen.getByTestId('progress')).toBeTruthy();
  });

  it('does not show quota card when quotaStatus is null', () => {
    wrap(<MessageTemplates channel="email" onSelect={vi.fn()} quotaStatus={null} />);
    expect(screen.queryByText('Quota Status')).toBeNull();
  });

  it('shows Attendance Reminder template for sms channel', () => {
    wrap(<MessageTemplates channel="sms" onSelect={vi.fn()} />);
    expect(screen.getByText('Attendance Reminder')).toBeTruthy();
  });
});
