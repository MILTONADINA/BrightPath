import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import { ComposeMessageForm } from '@/pages/parent/ComposeMessageForm';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultProps = {
  recipientType: 'principal' as const,
  onRecipientTypeChange: vi.fn(),
  selectedSubjectTeacherId: '',
  onSubjectTeacherChange: vi.fn(),
  subject: 'Test Subject',
  onSubjectChange: vi.fn(),
  body: 'Test body',
  onBodyChange: vi.fn(),
  priority: 'normal' as const,
  onPriorityChange: vi.fn(),
  recipientName: 'Principal Smith',
  className: 'Grade 5A',
  subjectTeachers: [],
  isSending: false,
  onSend: vi.fn()
};

describe('ComposeMessageForm', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ComposeMessageForm {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows the Compose Message title', () => {
    const { getByText } = wrap(<ComposeMessageForm {...defaultProps} />);
    expect(getByText('Compose Message')).toBeTruthy();
  });

  it('shows recipient name', () => {
    const { getByText } = wrap(<ComposeMessageForm {...defaultProps} />);
    expect(getByText('Principal Smith')).toBeTruthy();
  });

  it('shows send button', () => {
    const { getByText } = wrap(<ComposeMessageForm {...defaultProps} />);
    expect(getByText('Send Message')).toBeTruthy();
  });

  it('shows Sending state when isSending=true', () => {
    const { getByText } = wrap(<ComposeMessageForm {...defaultProps} isSending={true} />);
    expect(getByText('Sending...')).toBeTruthy();
  });

  it('shows subject teacher selector when recipientType is subject_teacher', () => {
    const teachers = [{ id: 't1', name: 'Mr. Kamau', subject: 'Math' }];
    const { getAllByTestId } = wrap(
      <ComposeMessageForm
        {...defaultProps}
        recipientType="subject_teacher"
        subjectTeachers={teachers}
      />
    );
    // Extra select appears for subject teacher
    expect(getAllByTestId('select').length).toBeGreaterThan(1);
  });

  it('does not show subject teacher selector for principal', () => {
    const { getAllByTestId } = wrap(<ComposeMessageForm {...defaultProps} recipientType="principal" />);
    // Only recipient and priority selects
    expect(getAllByTestId('select').length).toBe(2);
  });
});
