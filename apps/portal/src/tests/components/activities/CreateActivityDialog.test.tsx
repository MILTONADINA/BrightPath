import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/hooks/useActivities', () => ({
  useCreateActivity: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateActivity: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

// The wire shape: GET /staff returns the joined identity rows
// (STAFF_RECORD_INCLUDE = users + profiles), never flat first_name/last_name
// columns on the staff row itself.
vi.mock('@/hooks/queries/useStaff', () => ({
  useStaff: () => ({
    data: [{ id: 's1', staff_number: 'STF-001', users: { first_name: 'Jane', last_name: 'Smith' }, profiles: null }],
  }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-desc">{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ id, checked, onCheckedChange }: any) => (
    <input type="checkbox" id={id} checked={checked} onChange={(e) => onCheckedChange?.(e.target.checked)} readOnly={!onCheckedChange} />
  ),
}));

import { CreateActivityDialog } from '@/components/activities/CreateActivityDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('CreateActivityDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(
      <CreateActivityDialog open={false} onOpenChange={vi.fn()} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('shows Create Activity title in create mode', () => {
    wrap(<CreateActivityDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog-title')).toHaveTextContent('Create Activity');
  });

  it('shows Edit Activity title in edit mode', () => {
    const activity = {
      id: 'a1',
      activity_name: 'Chess Club',
      activity_type: 'club' as const,
      status: 'active' as const,
      tenant_id: 't1',
      description: '',
      coordinator_id: undefined,
      meeting_schedule: undefined,
      location: undefined,
      max_participants: undefined,
      created_at: '',
      updated_at: '',
    };
    wrap(<CreateActivityDialog open={true} onOpenChange={vi.fn()} activity={activity} />);
    expect(screen.getByTestId('dialog-title')).toHaveTextContent('Edit Activity');
  });

  it('shows create description', () => {
    wrap(<CreateActivityDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog-desc')).toHaveTextContent('Create a new extra-curricular activity');
  });

  it('shows edit description in edit mode', () => {
    const activity = {
      id: 'a1',
      activity_name: 'Chess Club',
      activity_type: 'club' as const,
      status: 'active' as const,
      tenant_id: 't1',
      description: '',
      coordinator_id: undefined,
      meeting_schedule: undefined,
      location: undefined,
      max_participants: undefined,
      created_at: '',
      updated_at: '',
    };
    wrap(<CreateActivityDialog open={true} onOpenChange={vi.fn()} activity={activity} />);
    expect(screen.getByTestId('dialog-desc')).toHaveTextContent('Update the details of this activity');
  });

  it('renders activity type options', () => {
    wrap(<CreateActivityDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Sports')).toBeInTheDocument();
    expect(screen.getByText('Club')).toBeInTheDocument();
    expect(screen.getByText('Academic')).toBeInTheDocument();
  });

  it('renders Activity Name label', () => {
    wrap(<CreateActivityDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Activity Name *')).toBeInTheDocument();
  });

  it('renders Cancel button', () => {
    wrap(<CreateActivityDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('renders Create Activity submit button', () => {
    wrap(<CreateActivityDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getAllByText('Create Activity').length).toBeGreaterThanOrEqual(1);
  });

  it('renders Update Activity button in edit mode', () => {
    const activity = {
      id: 'a1',
      activity_name: 'Chess Club',
      activity_type: 'club' as const,
      status: 'active' as const,
      tenant_id: 't1',
      description: '',
      coordinator_id: undefined,
      meeting_schedule: undefined,
      location: undefined,
      max_participants: undefined,
      created_at: '',
      updated_at: '',
    };
    wrap(<CreateActivityDialog open={true} onOpenChange={vi.fn()} activity={activity} />);
    expect(screen.getByText('Update Activity')).toBeInTheDocument();
  });

  it('renders staff coordinator option', () => {
    wrap(<CreateActivityDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
  });

  it('renders Arts & Culture activity type', () => {
    wrap(<CreateActivityDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Arts & Culture')).toBeInTheDocument();
  });
});
