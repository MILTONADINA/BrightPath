import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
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
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />,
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
  SelectValue: (props: any) => <div data-testid="selectvalue" {...props} />,
}));

import { ComposeAnnouncementDialog } from '@/pages/hod/ComposeAnnouncementDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  title: '',
  content: '',
  target: 'staff' as const,
};

describe('ComposeAnnouncementDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(
      <ComposeAnnouncementDialog
        open={false}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSend={vi.fn()}
        isPending={false}
      />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open', () => {
    const { getByTestId } = wrap(
      <ComposeAnnouncementDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSend={vi.fn()}
        isPending={false}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders title input', () => {
    const { getByTestId } = wrap(
      <ComposeAnnouncementDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSend={vi.fn()}
        isPending={false}
      />
    );
    expect(getByTestId('input')).toBeTruthy();
  });

  it('renders textarea for content', () => {
    const { getByTestId } = wrap(
      <ComposeAnnouncementDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSend={vi.fn()}
        isPending={false}
      />
    );
    expect(getByTestId('textarea')).toBeTruthy();
  });

  it('renders Send and Cancel buttons', () => {
    const { getAllByTestId } = wrap(
      <ComposeAnnouncementDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSend={vi.fn()}
        isPending={false}
      />
    );
    expect(getAllByTestId('button').length).toBeGreaterThanOrEqual(2);
  });

  it('shows Sending... when isPending', () => {
    const { container } = wrap(
      <ComposeAnnouncementDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={{ title: 'Test', content: 'Hello', target: 'all' }}
        onFormDataChange={vi.fn()}
        onSend={vi.fn()}
        isPending={true}
      />
    );
    expect(container.textContent).toContain('Sending...');
  });

  it('offers only backend-valid recipients (no rejected "parents" option)', () => {
    const { container } = wrap(
      <ComposeAnnouncementDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSend={vi.fn()}
        isPending={false}
      />
    );
    // 'parents'/'Student Guardians' 400s on @IsIn(['all','staff','students']) — must be gone.
    const items = container.querySelectorAll('[data-testid="selectitem"]');
    const values = Array.from(items).map((el) => el.getAttribute('value'));
    expect(values).toEqual(['staff', 'all']);
    expect(values).not.toContain('parents');
    expect(container.textContent).not.toContain('Student Guardians');
    expect(container.textContent).toContain('Department Staff Only');
  });
});
