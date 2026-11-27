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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value }: any) => <div data-testid="select" data-value={value}>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: (props: any) => <input type="checkbox" data-testid="checkbox" {...props} />
}));

vi.mock('@/pages/teacher/hooks/useTeacherMessagesLogic', () => ({
  MESSAGE_TEMPLATES: [
    { id: 't1', name: 'Fee Reminder', channel: 'email', subject: 'Fee Due', body: 'Pay now' },
  ],
}));

vi.mock('@/pages/teacher/MessageComposerSidebar', () => ({
  MessageComposerSidebar: () => <div data-testid="MessageComposerSidebar" />
}));

import { TeacherMessageComposer } from '@/pages/teacher/TeacherMessageComposer';
import type { TeacherMessageComposerProps } from '@/pages/teacher/TeacherMessageComposer.types';

const defaultProps: TeacherMessageComposerProps = {
  channel: 'email',
  setChannel: vi.fn(),
  recipientType: 'all_parents',
  setRecipientType: vi.fn(),
  selectedClassId: '',
  setSelectedClassId: vi.fn(),
  selectedRecipients: [],
  setSelectedRecipients: vi.fn(),
  subject: '',
  setSubject: vi.fn(),
  body: '',
  setBody: vi.fn(),
  selectedTemplate: '',
  isSendingMessage: false,
  teacherCourses: [],
  classParents: null,
  allParents: [],
  recipientCount: 0,
  quotaBlocked: false,
  aiLoading: false,
  aiAvailable: true,
  aiCapabilityLoading: false,
  aiCapabilityError: null,
  handleAISuggest: vi.fn(),
  handleTemplateSelect: vi.fn(),
  handleSend: vi.fn(),
  quotaStatus: null,
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TeacherMessageComposer', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<TeacherMessageComposer {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders Compose Message heading', () => {
    const { getByText } = wrap(<TeacherMessageComposer {...defaultProps} />);
    expect(getByText('Compose Message')).toBeTruthy();
  });

  it('renders Message Channel label', () => {
    const { getByText } = wrap(<TeacherMessageComposer {...defaultProps} />);
    expect(getByText('Message Channel')).toBeTruthy();
  });

  it('renders Recipients label', () => {
    const { getByText } = wrap(<TeacherMessageComposer {...defaultProps} />);
    expect(getByText('Recipients')).toBeTruthy();
  });

  it('renders Subject label', () => {
    const { getByText } = wrap(<TeacherMessageComposer {...defaultProps} />);
    expect(getByText('Subject')).toBeTruthy();
  });

  it('renders Message label', () => {
    const { getByText } = wrap(<TeacherMessageComposer {...defaultProps} />);
    expect(getByText('Message')).toBeTruthy();
  });

  it('renders MessageComposerSidebar', () => {
    const { getByTestId } = wrap(<TeacherMessageComposer {...defaultProps} />);
    expect(getByTestId('MessageComposerSidebar')).toBeTruthy();
  });

  it('shows Sending text when isSendingMessage is true', () => {
    const { getByText } = wrap(<TeacherMessageComposer {...defaultProps} isSendingMessage={true} />);
    expect(getByText('Sending...')).toBeTruthy();
  });

  it('shows SMS character count when channel is sms', () => {
    const { getByText } = wrap(<TeacherMessageComposer {...defaultProps} channel="sms" body="Hello" />);
    expect(getByText(/Character count: 5 \/ 160/)).toBeTruthy();
  });
});
