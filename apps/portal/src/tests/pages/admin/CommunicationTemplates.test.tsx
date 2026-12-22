import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';

type Form = { template_name: string; body_template: string; subject_template: string };

const h = vi.hoisted(() => ({
  state: {
    templates: [] as unknown[],
    pendingApprovals: [] as unknown[],
    isLoading: false,
    error: null as Error | null,
    isCreating: false,
  },
  createTemplate: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('@/hooks/useCommunicationTemplates', () => ({
  useCommunicationTemplates: () => ({ ...h.state, createTemplate: h.createTemplate, refetch: h.refetch }),
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => <button onClick={retry}>{title}</button>,
}));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, children }: { title: string; children?: ReactNode }) => <header><h1>{title}</h1>{children}</header>,
}));
vi.mock('@/pages/admin/CreateTemplateDialog', () => ({
  CreateTemplateDialog: <F extends Form>({ open, setFormData, toggleChannel, onSubmit }: {
    open: boolean;
    setFormData: Dispatch<SetStateAction<F>>;
    toggleChannel: (c: string) => void;
    onSubmit: () => void;
  }) => (
    <div data-testid="create-dialog" data-open={String(open)}>
      <button onClick={() => setFormData((prev) => ({ ...prev, template_name: 'Fee reminder', body_template: 'Pay by Friday' }))}>fill</button>
      <button onClick={() => toggleChannel('sms')}>toggle-sms</button>
      <button onClick={onSubmit}>submit</button>
    </div>
  ),
}));

import CommunicationTemplates from '@/pages/admin/CommunicationTemplates';

describe('CommunicationTemplates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.state = { templates: [], pendingApprovals: [], isLoading: false, error: null, isCreating: false };
  });

  it('shows only a progress indicator while templates load', () => {
    h.state = { ...h.state, isLoading: true };
    render(<CommunicationTemplates />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Communication Templates' })).toBeNull();
  });

  it('shows a retryable error instead of zero KPIs when the read fails', () => {
    h.state = { ...h.state, error: new Error('offline') };
    render(<CommunicationTemplates />);
    fireEvent.click(screen.getByRole('button', { name: 'Failed to load' }));
    expect(h.refetch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('No templates yet')).toBeNull();
  });

  it('shows the empty state, and "Create your first template" opens the create dialog', () => {
    render(<CommunicationTemplates />);
    expect(screen.getByRole('heading', { name: 'Communication Templates' })).toBeInTheDocument();
    expect(screen.getByText('No templates yet')).toBeInTheDocument();
    expect(screen.getByTestId('create-dialog')).toHaveAttribute('data-open', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Create your first template' }));
    expect(screen.getByTestId('create-dialog')).toHaveAttribute('data-open', 'true');
  });

  it('does not create a template without a name and body', () => {
    render(<CommunicationTemplates />);
    fireEvent.click(screen.getByRole('button', { name: 'submit' }));
    expect(h.createTemplate).not.toHaveBeenCalled();
  });

  it('creates the template with the exact payload, including the chosen channel and an empty variables array', () => {
    render(<CommunicationTemplates />);
    fireEvent.click(screen.getByRole('button', { name: 'fill' }));
    fireEvent.click(screen.getByRole('button', { name: 'toggle-sms' }));
    fireEvent.click(screen.getByRole('button', { name: 'submit' }));
    expect(h.createTemplate).toHaveBeenCalledWith({
      template_name: 'Fee reminder',
      template_type: 'announcement',
      subject_template: null,
      body_template: 'Pay by Friday',
      variables: [],
      default_channels: ['sms'],
      requires_approval: false,
      is_active: true,
    });
  });

  it('lists templates with type, approval and status', () => {
    h.state = {
      ...h.state,
      templates: [
        { id: 't1', template_name: 'Exam alert', template_type: 'alert', default_channels: ['email'], requires_approval: true, is_active: true, created_at: '2026-02-01T08:00:00Z' },
        { id: 't2', template_name: 'Old newsletter', template_type: 'newsletter', default_channels: [], requires_approval: false, is_active: false, created_at: '2026-01-01T08:00:00Z' },
      ],
    };
    render(<CommunicationTemplates />);
    const first = screen.getByText('Exam alert').closest('tr') as HTMLElement;
    expect(first).toHaveTextContent('alert');
    expect(first).toHaveTextContent('Required');
    expect(first).toHaveTextContent('Active');
    expect(screen.getByText('Old newsletter').closest('tr')).toHaveTextContent('Inactive');
    expect(screen.queryByText('No templates yet')).toBeNull();
  });
});
