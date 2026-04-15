import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

vi.mock('@/lib/api/teacher', () => ({}));

vi.mock('@mui/icons-material/AccessTime', () => ({ default: () => <span>time</span> }));
vi.mock('@mui/icons-material/AutoAwesome', () => ({ default: () => <span>AI</span> }));
vi.mock('@mui/icons-material/ChatBubble', () => ({ default: () => <span>chat</span> }));
vi.mock('@mui/icons-material/Mail', () => ({ default: () => <span>mail</span> }));
vi.mock('@mui/icons-material/People', () => ({ default: () => <span>people</span> }));
vi.mock('@mui/icons-material/Person', () => ({ default: () => <span>person</span> }));
vi.mock('@mui/icons-material/School', () => ({ default: () => <span>school</span> }));
vi.mock('@mui/icons-material/Send', () => ({ default: () => <span>send</span> }));
vi.mock('@mui/icons-material/Smartphone', () => ({ default: () => <span>phone</span> }));
vi.mock('@mui/icons-material/Description', () => ({ default: () => <span>desc</span> }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: (props: any) => <input type="checkbox" {...props} />,
}));

vi.mock('@/components/teacher/messages/MessageComposerRecipients', () => ({
  MessageComposerRecipients: () => <div data-testid="recipients" />,
}));

import { MessageComposer } from '@/components/teacher/messages/MessageComposer';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const baseProps = {
  channel: 'email' as const,
  setChannel: vi.fn(),
  recipientType: 'all_parents' as const,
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
  handleTemplateSelect: vi.fn(),
  teacherCourses: [],
  classParents: [],
  allParents: [],
  handleSend: vi.fn(),
  isSendingMessage: false,
  quotaBlocked: false,
  recipientCount: 0,
  handleAISuggest: vi.fn(),
  aiLoading: false,
};

describe('MessageComposer', () => {
  it('renders without crashing', () => {
    wrap(<MessageComposer {...baseProps} />);
    expect(screen.getByText('Compose Message')).toBeTruthy();
  });

  it('shows Message Channel label', () => {
    wrap(<MessageComposer {...baseProps} />);
    expect(screen.getByText('Message Channel')).toBeTruthy();
  });

  it('shows Subject label', () => {
    wrap(<MessageComposer {...baseProps} />);
    expect(screen.getByText('Subject')).toBeTruthy();
  });

  it('shows Message label', () => {
    wrap(<MessageComposer {...baseProps} />);
    expect(screen.getByText('Message')).toBeTruthy();
  });

  it('shows recipient count', () => {
    wrap(<MessageComposer {...baseProps} recipientCount={5} />);
    expect(screen.getByText('5')).toBeTruthy();
  });

  it('shows SMS character count when channel is sms', () => {
    wrap(<MessageComposer {...baseProps} channel="sms" body="hello world" />);
    expect(screen.getByText(/character count/i)).toBeTruthy();
  });

  it('does not show SMS character count for email', () => {
    wrap(<MessageComposer {...baseProps} channel="email" body="hello" />);
    expect(screen.queryByText(/character count/i)).toBeNull();
  });

  it('shows Recipients label via sub-component', () => {
    wrap(<MessageComposer {...baseProps} />);
    expect(screen.getByTestId('recipients')).toBeTruthy();
  });

  it('shows AI Suggest button', () => {
    wrap(<MessageComposer {...baseProps} />);
    expect(screen.getByText(/AI Suggest/i)).toBeTruthy();
  });

  it('shows Generating when aiLoading', () => {
    wrap(<MessageComposer {...baseProps} aiLoading />);
    expect(screen.getByText(/Generating/i)).toBeTruthy();
  });
});
