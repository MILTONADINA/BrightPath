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
vi.mock('@/components/ui/switch', () => ({ Switch: (p: any) => <input type="checkbox" role="switch" {...p} /> }));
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

import { RubricFormDialog, DeleteRubricDialog } from '@/pages/admin/RubricFormDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  name: '',
  description: '',
  max_points: 100,
  is_template: false,
};

describe('RubricFormDialog', () => {
  describe('RubricFormDialog component', () => {
    it('edits fields through setFormData, submits via onSubmit and cancels via onOpenChange(false)', () => {
      const setFormData = vi.fn();
      const onSubmit = vi.fn();
      const onOpenChange = vi.fn();
      const formData = { name: 'Essay', description: 'Writing', max_points: 50, is_template: false };
      wrap(
        <RubricFormDialog
          open={true}
          onOpenChange={onOpenChange}
          formData={formData}
          setFormData={setFormData}
          editRubricId={null}
          onSubmit={onSubmit}
          isPending={false}
          onClose={vi.fn()}
        />
      );
      expect(screen.getByLabelText('Rubric Name *')).toHaveValue('Essay');
      expect(screen.getByLabelText('Maximum Points')).toHaveValue(50);
      fireEvent.change(screen.getByLabelText('Rubric Name *'), { target: { value: 'Essay v2' } });
      expect(setFormData).toHaveBeenCalledWith({ ...formData, name: 'Essay v2' });
      fireEvent.change(screen.getByLabelText('Maximum Points'), { target: { value: '' } });
      expect(setFormData).toHaveBeenLastCalledWith({ ...formData, max_points: 100 });
      fireEvent.click(screen.getByRole('button', { name: 'Create Rubric' }));
      expect(onSubmit).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('shows Create Rubric title when not editing', () => {
      const { getAllByText } = wrap(
        <RubricFormDialog
          open={true}
          onOpenChange={vi.fn()}
          formData={defaultFormData}
          setFormData={vi.fn()}
          editRubricId={null}
          onSubmit={vi.fn()}
          isPending={false}
          onClose={vi.fn()}
        />
      );
      // "Create Rubric" appears in both DialogTitle and the submit button
      expect(getAllByText('Create Rubric').length).toBeGreaterThan(0);
    });

    it('shows Edit Rubric title when editing', () => {
      const { getByText } = wrap(
        <RubricFormDialog
          open={true}
          onOpenChange={vi.fn()}
          formData={defaultFormData}
          setFormData={vi.fn()}
          editRubricId="rubric-1"
          onSubmit={vi.fn()}
          isPending={false}
          onClose={vi.fn()}
        />
      );
      expect(getByText('Edit Rubric')).toBeTruthy();
    });

    it('shows Saving... when isPending', () => {
      const { getByText } = wrap(
        <RubricFormDialog
          open={true}
          onOpenChange={vi.fn()}
          formData={defaultFormData}
          setFormData={vi.fn()}
          editRubricId={null}
          onSubmit={vi.fn()}
          isPending={true}
          onClose={vi.fn()}
        />
      );
      expect(getByText('Saving...')).toBeTruthy();
    });
  });

  describe('DeleteRubricDialog component', () => {
    it('calls onDelete only when the Delete action is clicked', () => {
      const onDelete = vi.fn();
      wrap(
        <DeleteRubricDialog deleteRubricId="rubric-1" onClose={vi.fn()} onDelete={onDelete} />
      );
      expect(screen.getByText(/permanently delete the rubric/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(onDelete).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      expect(onDelete).toHaveBeenCalledTimes(1);
    });

    it('renders Delete Rubric? title when id is set', () => {
      const { getByText } = wrap(
        <DeleteRubricDialog deleteRubricId="rubric-1" onClose={vi.fn()} onDelete={vi.fn()} />
      );
      expect(getByText('Delete Rubric?')).toBeTruthy();
    });
  });
});
