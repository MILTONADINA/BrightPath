import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: (props: any) => <div data-testid="progress" role="progressbar" aria-valuenow={props.value} />
}));

vi.mock('@/pages/teacher/hooks/useTeacherMessagesLogic', () => ({
  MESSAGE_TEMPLATES: [
    { id: 't1', name: 'Fee Reminder', channel: 'email', subject: 'Fee Due', body: 'Pay now' },
    { id: 't2', name: 'Attendance Alert', channel: 'sms', subject: '', body: 'Absent today' },
  ],
}));

import { MessageComposerSidebar } from '@/pages/teacher/MessageComposerSidebar';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MessageComposerSidebar', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <MessageComposerSidebar
        channel="email"
        quotaStatus={null}
        handleTemplateSelect={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders Quick Templates heading', () => {
    const { getByText } = wrap(
      <MessageComposerSidebar
        channel="email"
        quotaStatus={null}
        handleTemplateSelect={vi.fn()}
      />
    );
    expect(getByText('Quick Templates')).toBeTruthy();
  });

  it('renders templates for email channel', () => {
    const { getByText } = wrap(
      <MessageComposerSidebar
        channel="email"
        quotaStatus={null}
        handleTemplateSelect={vi.fn()}
      />
    );
    expect(getByText('Fee Reminder')).toBeTruthy();
  });

  it('renders quota status when provided for sms', () => {
    const { getByText, getAllByText } = wrap(
      <MessageComposerSidebar
        channel="sms"
        quotaStatus={{ current: 50, limit: 100, percentUsed: 50, available: 50 }}
        handleTemplateSelect={vi.fn()}
      />
    );
    expect(getByText('Quota Status')).toBeTruthy();
    expect(getAllByText(/50/).length).toBeGreaterThan(0);
  });

  it('renders unlimited text when quota is unlimited', () => {
    const { getByText } = wrap(
      <MessageComposerSidebar
        channel="email"
        quotaStatus={{ unlimited: true }}
        handleTemplateSelect={vi.fn()}
      />
    );
    expect(getByText('Unlimited')).toBeTruthy();
  });

  it('does not render quota card when quotaStatus is null', () => {
    const { queryByText } = wrap(
      <MessageComposerSidebar
        channel="email"
        quotaStatus={null}
        handleTemplateSelect={vi.fn()}
      />
    );
    expect(queryByText('Quota Status')).toBeNull();
  });
});
