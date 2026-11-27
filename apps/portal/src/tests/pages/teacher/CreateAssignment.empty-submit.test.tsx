/**
 * Empty-submit validation for the teacher Create Assignment page.
 *
 * Renders the REAL page, its real form hook (resolver wiring), the real zod
 * schema and the real `@/components/ui/form` primitives; only data sources
 * are stubbed. Submitting with nothing filled in must surface every schema
 * required-field message and must not call the create mutation.
 *
 * Regression: the locked `@hookform/resolvers` 4.x zodResolver rethrew Zod 4
 * errors, so handleSubmit rejected and no message rendered.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const createMutateAsync = vi.fn().mockResolvedValue({ id: 'new-assignment-1' });

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1' } }),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));

vi.mock('@/lib/api/teacher-portal', () => ({
  teacherPortalService: {
    getTeacherClassSubjects: vi.fn().mockResolvedValue([]),
    getTerms: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('@/hooks/useAssignments', () => ({
  useCreateAssignment: () => ({ mutateAsync: createMutateAsync, isPending: false }),
  useUpdateAssignment: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAssignment: () => ({ data: null, isLoading: false }),
  useUploadAssignmentFile: () => ({ mutateAsync: vi.fn() }),
  useDeleteFile: () => ({ mutate: vi.fn() }),
}));

vi.mock('react-dropzone', () => ({
  useDropzone: () => ({ getRootProps: () => ({}), getInputProps: () => ({}), isDragActive: false }),
}));

import CreateAssignment from '@/pages/teacher/CreateAssignment';

const REQUIRED_MESSAGES = [
  'Title is required',
  'Course is required',
  'Class is required',
  'Term is required',
  'Due date is required',
];

describe('Create Assignment — empty submit', () => {
  it('shows every required-field message and does not create the assignment', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CreateAssignment />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Create Assignment' }));

    for (const message of REQUIRED_MESSAGES) {
      expect(await screen.findByText(message)).toBeTruthy();
    }
    await waitFor(() => expect(createMutateAsync).not.toHaveBeenCalled());
  });
});
