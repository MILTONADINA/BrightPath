import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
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
vi.mock('@/components/ui/switch', () => ({ Switch: (p: any) => <input type="checkbox" role="switch" {...p} /> }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <div />,
}));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children }: any) => <div>{children}</div>,
  AlertDialogAction: ({ children, ...p }: any) => <button {...p}>{children}</button>,
  AlertDialogCancel: ({ children, ...p }: any) => <button {...p}>{children}</button>,
  AlertDialogContent: ({ children }: any) => <div>{children}</div>,
  AlertDialogDescription: ({ children }: any) => <div>{children}</div>,
  AlertDialogFooter: ({ children }: any) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: any) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: any) => <div>{children}</div>,
}));

import { CreateReportTemplateDialog, DeleteReportTemplateDialog } from '@/pages/admin/ReportTemplateDialogs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  name: '',
  description: '',
  report_type: 'finance' as const,
  is_public: false,
};

describe('ReportTemplateDialogs', () => {
  describe('CreateReportTemplateDialog', () => {
    it('renders without crashing', () => {
      const { container } = wrap(
        <CreateReportTemplateDialog
          open={false}
          onOpenChange={vi.fn()}
          formData={defaultFormData}
          setFormData={vi.fn()}
          onSubmit={vi.fn()}
          isCreating={false}
        />
      );
      expect(container).toBeTruthy();
    });

    it('renders Create Report Template title', () => {
      const { getByText } = wrap(
        <CreateReportTemplateDialog
          open={true}
          onOpenChange={vi.fn()}
          formData={defaultFormData}
          setFormData={vi.fn()}
          onSubmit={vi.fn()}
          isCreating={false}
        />
      );
      expect(getByText('Create Report Template')).toBeTruthy();
    });

    it('shows Creating... when isCreating is true', () => {
      const { getByText } = wrap(
        <CreateReportTemplateDialog
          open={true}
          onOpenChange={vi.fn()}
          formData={defaultFormData}
          setFormData={vi.fn()}
          onSubmit={vi.fn()}
          isCreating={true}
        />
      );
      expect(getByText('Creating...')).toBeTruthy();
    });
  });

  describe('DeleteReportTemplateDialog', () => {
    it('renders without crashing when deleteTemplateId is null', () => {
      const { container } = wrap(
        <DeleteReportTemplateDialog
          deleteTemplateId={null}
          onClose={vi.fn()}
          onDelete={vi.fn()}
        />
      );
      expect(container).toBeTruthy();
    });

    it('renders Delete Template? title when id is set', () => {
      const { getByText } = wrap(
        <DeleteReportTemplateDialog
          deleteTemplateId="tmpl-1"
          onClose={vi.fn()}
          onDelete={vi.fn()}
        />
      );
      expect(getByText('Delete Template?')).toBeTruthy();
    });
  });
});
