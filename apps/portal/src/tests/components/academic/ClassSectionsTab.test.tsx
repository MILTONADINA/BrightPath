import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }));

const createClass = vi.fn().mockResolvedValue(undefined);
const updateClass = vi.fn().mockResolvedValue(undefined);
const classesWire = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));

vi.mock('@/hooks/useClasses', () => ({
  useClasses: () => ({ classes: [], isLoading: false, error: classesWire.error, refetch: classesWire.refetch, createClass, updateClass, deleteClass: vi.fn(), isCreating: false, isUpdating: false }),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({ data: [{ id: 'ay1', school_id: 'org-from-year' }], isLoading: false, error: null }),
}));

vi.mock('@/hooks/useGradeLevels', () => ({
  useGradeLevels: () => ({ gradeLevels: [{ id: 'gl1', organization_id: 'org-from-grade' }] }),
}));

vi.mock('@/hooks/queries/useStaff', () => ({
  useStaff: () => ({ data: [], isLoading: false, error: null }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick }: any) => <button data-testid="button" onClick={onClick}>{children}</button>,
}));

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ children, ...props }: any) => <div data-testid="confirmationdialog" {...props}>{children}</div>,
}));

// Capture the props the tab passes to the dialog so the test can drive
// formData + onSubmit directly (the dialog UI itself is out of scope here).
let lastDialogProps: any = null;
vi.mock('@/components/academic/ClassSectionsDialog', () => ({
  ClassSectionsDialog: (props: any) => {
    lastDialogProps = props;
    return <div data-testid="ClassSectionsDialog" />;
  },
}));

import { ClassSectionsTab } from '@/components/academic/ClassSectionsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>,
);

const noopEvent = { preventDefault: vi.fn() } as unknown as React.FormEvent;

describe('ClassSectionsTab', () => {
  beforeEach(() => {
    createClass.mockClear();
    updateClass.mockClear();
    toastError.mockClear();
    lastDialogProps = null;
    classesWire.error = null;
  });

  it('shows the "No Classes" empty state (not an error) for a successful empty class list', () => {
    wrap(<ClassSectionsTab />);
    expect(screen.getByRole('heading', { level: 3, name: 'No Classes' })).toBeInTheDocument();
    expect(screen.queryByText('Classes unavailable')).toBeNull();
  });

  it('does not present a failed class read as an empty class list', () => {
    classesWire.error = new Error('classes unavailable');
    wrap(<ClassSectionsTab />);
    expect(screen.getByText('Classes unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No Classes')).toBeNull();
  });

  it('create payload includes a derived organization_id from the grade level', async () => {
    wrap(<ClassSectionsTab />);
    expect(lastDialogProps).toBeTruthy();

    // editingClass is null by default → CREATE branch.
    lastDialogProps.setFormData({
      name: 'Form 1 East',
      capacity: 40,
      academic_year_id: 'ay1',
      grade_level_id: 'gl1',
      room_number: '',
      class_teacher_id: '',
    });

    await waitFor(() => expect(lastDialogProps.formData.grade_level_id).toBe('gl1'));
    await lastDialogProps.onSubmit(noopEvent);

    expect(createClass).toHaveBeenCalledTimes(1);
    expect(createClass).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Form 1 East',
        academic_year_id: 'ay1',
        grade_level_id: 'gl1',
        organization_id: 'org-from-grade',
      }),
    );
  });

  it('blocks create and shows an error when grade level / academic year are missing', async () => {
    wrap(<ClassSectionsTab />);

    lastDialogProps.setFormData({
      name: 'Incomplete',
      capacity: 40,
      academic_year_id: '',
      grade_level_id: '',
      room_number: '',
      class_teacher_id: '',
    });

    await waitFor(() => expect(lastDialogProps.formData.name).toBe('Incomplete'));
    await lastDialogProps.onSubmit(noopEvent);

    expect(createClass).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledTimes(1);
  });
});
