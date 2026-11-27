/**
 * Invalid-submit validation for the Add Grade dialog.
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

const mutateAsync = vi.hoisted(() => vi.fn().mockResolvedValue({}));
vi.mock('@/hooks/useGrades', () => ({
  useUpsertGrade: () => ({ mutateAsync, isPending: false }),
}));

import { AddGradeDialog } from '@/components/grades/AddGradeDialog';

const STUDENT = '11111111-1111-4111-8111-111111111111';
const SUBJECT = '22222222-2222-4222-8222-222222222222';

describe('AddGradeDialog — submit without an assessment name', () => {
  it('shows "Assessment name is required" and does not save a grade', async () => {
    render(<AddGradeDialog open onOpenChange={vi.fn()} studentId={STUDENT} subjectId={SUBJECT} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Add Grade' }));

    expect(await screen.findByText('Assessment name is required')).toBeTruthy();
    await waitFor(() => expect(mutateAsync).not.toHaveBeenCalled());
  });
});
