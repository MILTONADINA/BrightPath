import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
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
  Dialog: ({ children, open }: { children?: React.ReactNode; open?: boolean }) => (open ? <div>{children}</div> : null),
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children, open }: { children?: React.ReactNode; open?: boolean }) => (open ? <div>{children}</div> : null),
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
    it('shows no form while closed; when open, Cancel closes it and Create Template submits once', () => {
      const onOpenChange = vi.fn();
      const onSubmit = vi.fn();
      const props = { onOpenChange, formData: defaultFormData, setFormData: vi.fn(), onSubmit, isCreating: false };
      const { queryByText, getByText, rerender } = wrap(<CreateReportTemplateDialog open={false} {...props} />);
      expect(queryByText('Create Report Template')).toBeNull();
      expect(queryByText('Create Template')).toBeNull();

      rerender(
        <QueryClientProvider client={qc}><MemoryRouter><CreateReportTemplateDialog open {...props} /></MemoryRouter></QueryClientProvider>
      );
      fireEvent.click(getByText('Cancel'));
      expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
      expect(onSubmit).not.toHaveBeenCalled();
      fireEvent.click(getByText('Create Template'));
      expect(onSubmit).toHaveBeenCalledTimes(1);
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
    it('shows no delete confirmation while no template is selected, and deletes only on confirm', () => {
      const onDelete = vi.fn();
      const { queryByText, getByText, rerender } = wrap(
        <DeleteReportTemplateDialog deleteTemplateId={null} onClose={vi.fn()} onDelete={onDelete} />
      );
      expect(queryByText('Delete Template?')).toBeNull();
      expect(queryByText('Delete')).toBeNull();

      rerender(
        <QueryClientProvider client={qc}><MemoryRouter>
          <DeleteReportTemplateDialog deleteTemplateId="tmpl-1" onClose={vi.fn()} onDelete={onDelete} />
        </MemoryRouter></QueryClientProvider>
      );
      expect(onDelete).not.toHaveBeenCalled();
      fireEvent.click(getByText('Delete'));
      expect(onDelete).toHaveBeenCalledTimes(1);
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
