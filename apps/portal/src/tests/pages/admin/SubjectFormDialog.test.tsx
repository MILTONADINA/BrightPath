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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.mock('@/hooks/useSubjectCatalog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useSubjectCatalog')>();
  return { ...actual, useSubjectCatalog: () => ({ data: [], isLoading: false }) };
});

vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...props }: any) => <label {...props}>{children}</label> }));
vi.mock('@/components/ui/textarea', () => ({ Textarea: (props: any) => <textarea {...props} /> }));
vi.mock('@/components/ui/switch', () => ({ Switch: (props: any) => <input type="checkbox" {...props} /> }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children, open }: any) => open ? <div data-testid="alert-dialog">{children}</div> : null,
  AlertDialogContent: ({ children }: any) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: any) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: any) => <div>{children}</div>,
  AlertDialogDescription: ({ children }: any) => <div>{children}</div>,
  AlertDialogFooter: ({ children }: any) => <div>{children}</div>,
  AlertDialogCancel: ({ children }: any) => <button>{children}</button>,
  AlertDialogAction: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

import { SubjectFormDialog, DeleteSubjectDialog } from '@/pages/admin/SubjectFormDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  subject_code: 'MATH101',
  name: 'Mathematics',
  category: 'core' as const,
  description: 'Core math subject',
};

describe('SubjectFormDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <SubjectFormDialog
        open={false}
        onOpenChange={vi.fn()}
        editingSubject={null}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={false}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders Add Subject title when open and no editingSubject', () => {
    const { getByTestId } = wrap(
      <SubjectFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editingSubject={null}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={false}
      />
    );
    expect(getByTestId('dialog-title').textContent).toBe('Add Subject');
  });

  it('renders Edit Subject title when editing', () => {
    const editingSubject = { id: '1', code: 'MATH101', name: 'Mathematics', is_core: true, category: 'Core', description: '' } as any;
    const { getByTestId } = wrap(
      <SubjectFormDialog
        open={true}
        onOpenChange={vi.fn()}
        editingSubject={editingSubject}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={false}
      />
    );
    expect(getByTestId('dialog-title').textContent).toBe('Edit Subject');
  });
});

describe('DeleteSubjectDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <DeleteSubjectDialog open={false} onOpenChange={vi.fn()} onDelete={vi.fn()} isPending={false} />
    );
    expect(queryByTestId('alert-dialog')).toBeNull();
  });

  it('renders when open', () => {
    const { getByTestId } = wrap(
      <DeleteSubjectDialog open={true} onOpenChange={vi.fn()} onDelete={vi.fn()} isPending={false} />
    );
    expect(getByTestId('alert-dialog')).toBeTruthy();
  });
});
