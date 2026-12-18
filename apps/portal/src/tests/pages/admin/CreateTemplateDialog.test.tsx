import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));
vi.mock('@/components/ui/input', () => ({ Input: (p: any) => <input {...p} /> }));
vi.mock('@/components/ui/textarea', () => ({ Textarea: (p: any) => <textarea {...p} /> }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <div />,
}));
vi.mock('@/components/ui/checkbox', () => ({ Checkbox: (p: any) => <input type="checkbox" {...p} /> }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));

import { CreateTemplateDialog } from '@/pages/admin/CreateTemplateDialog';
import type { TemplateFormData } from '@/pages/admin/CreateTemplateDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData: TemplateFormData = {
  template_name: '',
  template_type: 'reminder',
  subject_template: '',
  body_template: '',
  default_channels: [],
  requires_approval: false,
  is_active: true,
};

describe('CreateTemplateDialog', () => {
  it('edits the name via setFormData, reflects selected channels, and wires submit/cancel', () => {
    const setFormData = vi.fn();
    const onSubmit = vi.fn();
    const onOpenChange = vi.fn();
    const formData: TemplateFormData = { ...defaultFormData, template_name: 'Fee reminder', default_channels: ['sms'] };
    wrap(
      <CreateTemplateDialog
        open={true}
        onOpenChange={onOpenChange}
        formData={formData}
        setFormData={setFormData}
        templateTypes={[{ id: 'reminder', label: 'Reminder' }]}
        channels={['email', 'sms']}
        channelIcons={{ email: () => <span />, sms: () => <span /> }}
        onSubmit={onSubmit}
        isCreating={false}
        toggleChannel={vi.fn()}
      />
    );
    expect(screen.getByLabelText('Template Name *')).toHaveValue('Fee reminder');
    fireEvent.change(screen.getByLabelText('Template Name *'), { target: { value: 'Fee reminder v2' } });
    expect(setFormData).toHaveBeenCalledWith({ ...formData, template_name: 'Fee reminder v2' });
    expect(document.getElementById('sms')).toBeChecked();
    expect(document.getElementById('email')).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm create template' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel creation' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders Create Template title', () => {
    const { getAllByText } = wrap(
      <CreateTemplateDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        setFormData={vi.fn()}
        templateTypes={[]}
        channels={[]}
        channelIcons={{}}
        onSubmit={vi.fn()}
        isCreating={false}
        toggleChannel={vi.fn()}
      />
    );
    expect(getAllByText('Create Template').length).toBeGreaterThan(0);
  });

  it('shows Creating... when isCreating is true', () => {
    const { getByText } = wrap(
      <CreateTemplateDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        setFormData={vi.fn()}
        templateTypes={[]}
        channels={[]}
        channelIcons={{}}
        onSubmit={vi.fn()}
        isCreating={true}
        toggleChannel={vi.fn()}
      />
    );
    expect(getByText('Creating...')).toBeTruthy();
  });
});
