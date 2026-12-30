import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <textarea data-testid="textarea" {...props}>{children}</textarea>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));

// TemplatesTable is imported by TemplateDialogs for the EmailTemplate type
vi.mock('@/pages/platform/TemplatesTable', async () => {
  const actual = await vi.importActual('@/pages/platform/TemplatesTable');
  return actual;
});

import { EditTemplateDialog, PreviewTemplateDialog } from '@/pages/platform/TemplateDialogs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleTemplate = {
  id: 'template-new',
  name: 'Welcome Email',
  subject: 'Welcome to BrightPath',
  body: 'Hello {{user_name}}, welcome!',
  type: 'email' as const,
  category: 'system' as const,
  variables: ['user_name', 'school_name'],
  is_active: true,
};

describe('EditTemplateDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <EditTemplateDialog
        open={false}
        onOpenChange={vi.fn()}
        template={sampleTemplate}
        onTemplateChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders when open with template', () => {
    const { getByTestId } = wrap(
      <EditTemplateDialog
        open={true}
        onOpenChange={vi.fn()}
        template={sampleTemplate}
        onTemplateChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders with null template', () => {
    const { getByTestId } = wrap(
      <EditTemplateDialog
        open={true}
        onOpenChange={vi.fn()}
        template={null}
        onTemplateChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('disables Save Template with a progress indicator while saving, so a click cannot save twice', () => {
    const onSave = vi.fn();
    const { getByRole } = wrap(
      <EditTemplateDialog
        open={true}
        onOpenChange={vi.fn()}
        template={sampleTemplate}
        onTemplateChange={vi.fn()}
        onSave={onSave}
        isSaving={true}
      />
    );
    const save = getByRole('button', { name: /Save Template/ });
    expect(save).toBeDisabled();
    expect(getByRole('progressbar')).toBeInTheDocument();
    fireEvent.click(save);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves on Save Template and reports a subject edit merged into the template when idle', () => {
    const onSave = vi.fn();
    const onTemplateChange = vi.fn();
    const { getByRole, getByDisplayValue, queryByRole } = wrap(
      <EditTemplateDialog
        open={true}
        onOpenChange={vi.fn()}
        template={sampleTemplate}
        onTemplateChange={onTemplateChange}
        onSave={onSave}
        isSaving={false}
      />
    );
    expect(queryByRole('progressbar')).toBeNull();
    fireEvent.change(getByDisplayValue('Welcome to BrightPath'), { target: { value: 'Hi' } });
    expect(onTemplateChange).toHaveBeenCalledExactlyOnceWith({ ...sampleTemplate, subject: 'Hi' });
    fireEvent.click(getByRole('button', { name: 'Save Template' }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});

describe('PreviewTemplateDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <PreviewTemplateDialog
        open={false}
        onOpenChange={vi.fn()}
        template={sampleTemplate}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders when open with template', () => {
    const { getByTestId } = wrap(
      <PreviewTemplateDialog
        open={true}
        onOpenChange={vi.fn()}
        template={sampleTemplate}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders with null template', () => {
    const { getByTestId } = wrap(
      <PreviewTemplateDialog
        open={true}
        onOpenChange={vi.fn()}
        template={null}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });
});
