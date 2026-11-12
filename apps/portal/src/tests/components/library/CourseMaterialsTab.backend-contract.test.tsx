/**
 * F0078 — "Course Materials crashes on the first real backend record".
 *
 * Every row here is exactly what `GET /lms/materials/detailed` emits
 * (material_type / file_size_bytes / file_url / visibility). Against the
 * pre-fix component the first row threw inside getFileIcon(material.file_type)
 * because file_type does not exist on the payload.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

let roles = new Set<string>(['admin']);

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [],
    hasRole: (r: string) => roles.has(r),
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
// FR-001: the LMS materials capability is enabled for these content tests.
vi.mock('@/hooks/useLmsCapabilities', () => ({
  useLmsCapabilities: () => ({ data: ['materials'], isSuccess: true, isPending: false, isError: false, refetch: vi.fn() }),
  useLmsCapability: (capability: string) => ({ isCapabilityEnabled: capability === 'materials', isSuccess: true, isPending: false, isError: false, refetch: vi.fn() }),
}));


const materialsQuery = { data: undefined as unknown, isLoading: false, isError: false };
const downloadMutate = vi.fn();

vi.mock('@/hooks/useCourseMaterials', () => ({
  useCourseMaterials: () => materialsQuery,
  usePublishCourseMaterial: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteCourseMaterial: () => ({ mutate: vi.fn(), isPending: false }),
  useDownloadCourseMaterial: () => ({ mutate: downloadMutate, isPending: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button type="button" {...props}>{children}</button>
}));
vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));
vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table {...props}><tbody>{children}</tbody></table>,
  TableBody: ({ children }: any) => <>{children}</>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHeader: ({ children }: any) => <>{children}</>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
}));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  // A closed dropdown renders no items — keeps type labels out of the DOM.
  SelectContent: () => null,
  SelectItem: ({ children }: any) => <div>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children }: any) => <span>{children}</span>,
}));
vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children }: any) => <div data-testid="alertdialog">{children}</div>,
  AlertDialogAction: ({ children, ...props }: any) => <button type="button" {...props}>{children}</button>,
  AlertDialogCancel: ({ children }: any) => <button type="button">{children}</button>,
  AlertDialogContent: ({ children }: any) => <div>{children}</div>,
  AlertDialogDescription: ({ children }: any) => <div>{children}</div>,
  AlertDialogFooter: ({ children }: any) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: any) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/library/UploadMaterialDialog', () => ({
  UploadMaterialDialog: () => <div data-testid="UploadMaterialDialog" />
}));

import { CourseMaterialsTab } from '@/components/library/CourseMaterialsTab';

const wrap = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><CourseMaterialsTab /></MemoryRouter>
  </QueryClientProvider>
);

const storedDoc = {
  id: 'F0078-doc',
  tenant_id: 't1',
  organization_id: 'o1',
  course_id: 'c1',
  subject_id: null,
  class_id: 'cls1',
  material_type: 'document',
  title: 'F0078 Algebra Notes',
  description: 'F0078 chapter one',
  file_url: 'tenants/t1/materials/f0078-algebra.pdf',
  external_url: null,
  file_size_bytes: 2 * 1024 * 1024,
  duration_seconds: null,
  uploaded_by: 'u1',
  visibility: 'students_only',
  display_order: 1,
  created_at: '2026-02-03T10:00:00.000Z',
  updated_at: '2026-02-03T10:00:00.000Z',
  courses: { name: 'F0078 Mathematics', code: 'MATH-1' },
};

const draftDoc = { ...storedDoc, id: 'F0078-draft', title: 'F0078 Draft Worksheet', visibility: 'draft' };

const linkOnly = {
  ...storedDoc,
  id: 'F0078-link',
  title: 'F0078 Khan Video Link',
  material_type: 'link',
  file_url: null,
  external_url: 'https://example.org/f0078',
  file_size_bytes: null,
};

describe('CourseMaterialsTab against the real /lms/materials/detailed shape (F0078)', () => {
  beforeEach(() => {
    roles = new Set(['admin']);
    materialsQuery.data = undefined;
    materialsQuery.isLoading = false;
    materialsQuery.isError = false;
    downloadMutate.mockClear();
  });

  // ---- REGRESSION ----
  it('renders a real backend material row without crashing', () => {
    materialsQuery.data = [storedDoc];

    wrap();

    expect(screen.getByText('F0078 Algebra Notes')).toBeInTheDocument();
    expect(screen.getByText('F0078 Mathematics')).toBeInTheDocument();
    // file_size_bytes → a real size, not NaN MB.
    expect(screen.getByText('2.00 MB')).toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).toBeNull();
  });

  // ---- REGRESSION ----
  it('derives the published badge from visibility', () => {
    materialsQuery.data = [storedDoc, draftDoc];

    wrap();

    const badges = screen.getAllByTestId('badge').map((n) => n.textContent);
    expect(badges.length).toBeGreaterThan(0);
    expect(badges).toContain('Published');
    expect(badges).toContain('Draft');
  });

  // ---- REGRESSION ----
  it('shows published materials to a student', () => {
    // Pre-fix this read the non-existent `is_published`, so a student saw
    // an empty library no matter what the backend returned.
    roles = new Set(['student']);
    materialsQuery.data = [storedDoc, draftDoc];

    wrap();

    expect(screen.getByText('F0078 Algebra Notes')).toBeInTheDocument();
    expect(screen.queryByText('F0078 Draft Worksheet')).toBeNull();
  });

  // ---- PRESERVATION ----
  it('keeps a link-only material and disables its download button', () => {
    materialsQuery.data = [linkOnly];

    wrap();

    expect(screen.getByText('F0078 Khan Video Link')).toBeInTheDocument();
    // Two not-available placeholders: the class name the endpoint never sends,
    // and the byte count a link material genuinely has none of. Never "0.00 MB".
    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(screen.queryByText('0.00 MB')).toBeNull();
    expect(screen.getByLabelText('Download F0078 Khan Video Link')).toBeDisabled();
  });

  // ---- PRESERVATION ----
  it('downloads a stored material with the mapped file_url and derived file name', () => {
    materialsQuery.data = [storedDoc];

    wrap();
    const button = screen.getByLabelText('Download F0078 Algebra Notes');
    expect(button).not.toBeDisabled();
    button.click();

    expect(downloadMutate).toHaveBeenCalledWith({
      id: 'F0078-doc',
      filePath: 'tenants/t1/materials/f0078-algebra.pdf',
      fileName: 'f0078-algebra.pdf',
    });
  });

  // ---- PRESERVATION ----
  it('renders the genuinely-empty state when the backend returns no materials', () => {
    materialsQuery.data = [];

    wrap();

    expect(screen.getByText('No materials found')).toBeInTheDocument();
    expect(screen.queryByText(/Couldn't load course materials/)).toBeNull();
  });

  // ---- REGRESSION ----
  it('renders a distinct failure state, not "No materials found", when the load fails', () => {
    materialsQuery.data = undefined;
    materialsQuery.isError = true;

    wrap();

    expect(screen.getByText(/Couldn't load course materials/)).toBeInTheDocument();
    expect(screen.queryByText('No materials found')).toBeNull();
  });
});
