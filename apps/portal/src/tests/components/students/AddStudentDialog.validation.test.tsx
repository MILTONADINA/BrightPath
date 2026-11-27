/**
 * Invalid-submit validation for the Add Student (learner enrolment) dialog.
 *
 * Renders the REAL component, its zod schema, resolver wiring and UI
 * primitives; only data sources are stubbed. Submitting invalid input must
 * show the schema's field message and must not call the write.
 *
 * Regression: the locked `@hookform/resolvers` 4.x zodResolver rethrew Zod 4
 * errors, so handleSubmit rejected and no message rendered.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const createStudent = vi.hoisted(() => vi.fn());
const checkQuota = vi.hoisted(() => vi.fn().mockResolvedValue({ allowed: true }));
vi.mock('@/hooks/useStudents', () => ({
  useCreateStudent: () => ({ mutate: createStudent, isPending: false }),
}));
vi.mock('@/hooks/useQuotaCheck', () => ({
  useQuotaCheck: () => ({ checkQuota, isChecking: false }),
  QUOTA_KEYS: { MAX_STUDENTS: 'max_students' },
}));
vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => ({ data: [], error: null, isLoading: false, refetch: vi.fn() }),
  useAcademicYears: () => ({ data: [], error: null, isLoading: false, refetch: vi.fn() }),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, profile: { id: 'u1', tenant_id: 't1', school_id: 's1' } }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { AddStudentDialog } from '@/components/students/AddStudentDialog';

const REQUIRED_MESSAGES = [
  'Name must be at least 2 characters',
  'Date of birth is required',
  'Admission number is required',
];

describe('AddStudentDialog — empty submit', () => {
  it('shows the required learner-field messages and does not create the student', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AddStudentDialog open onOpenChange={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Add Student' }));

    for (const message of REQUIRED_MESSAGES) {
      expect(await screen.findByText(message)).toBeTruthy();
    }
    await waitFor(() => {
      expect(checkQuota).not.toHaveBeenCalled();
      expect(createStudent).not.toHaveBeenCalled();
    });
  });
});
