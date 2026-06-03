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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

import { AnnouncementFormDialog } from '@/pages/platform/AnnouncementFormDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  title: 'Test Announcement',
  message: 'This is a test message',
  type: 'info' as const,
  priority: 'medium' as const,
  start_date: '',
  end_date: '',
  is_published: false
};

describe('AnnouncementFormDialog', () => {
  it('renders without crashing with open=false', () => {
    const { container } = wrap(
      <AnnouncementFormDialog
        open={false}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
        isEditing={false}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows Create Announcement title when not editing', () => {
    const { getByText } = wrap(
      <AnnouncementFormDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
        isEditing={false}
      />
    );
    expect(getByText('Create Announcement')).toBeTruthy();
  });

  it('shows Edit Announcement title when editing', () => {
    const { getByText } = wrap(
      <AnnouncementFormDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
        isEditing={true}
      />
    );
    expect(getByText('Edit Announcement')).toBeTruthy();
  });

  it('shows form field labels', () => {
    const { getByText } = wrap(
      <AnnouncementFormDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
        isEditing={false}
      />
    );
    expect(getByText('Title *')).toBeTruthy();
    expect(getByText('Message *')).toBeTruthy();
    expect(getByText('Type')).toBeTruthy();
    expect(getByText('Priority')).toBeTruthy();
  });

  it('shows cancel and save buttons', () => {
    const { getByText } = wrap(
      <AnnouncementFormDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
        isEditing={false}
      />
    );
    expect(getByText('Cancel')).toBeTruthy();
    expect(getByText('Save')).toBeTruthy();
  });

  it('shows saving state when isSaving=true', () => {
    const { getByText } = wrap(
      <AnnouncementFormDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={true}
        isEditing={false}
      />
    );
    expect(getByText('Saving...')).toBeTruthy();
  });
});
