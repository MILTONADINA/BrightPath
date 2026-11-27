/**
 * Invalid-submit validation for the Create Attendance Session dialog.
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

const createAttendanceSession = vi.hoisted(() => vi.fn().mockResolvedValue({ id: 'session-1' }));
vi.mock('@/lib/api/attendance', () => ({
  fetchClassSectionsForAttendance: vi.fn().mockResolvedValue([{ id: 'cs-1', name: 'Grade 4 East' }]),
  createAttendanceSession,
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));

import { CreateSessionDialog } from '@/components/attendance/CreateSessionDialog';

describe('CreateSessionDialog — submit without a class', () => {
  it('shows "Class is required" and does not create a session', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CreateSessionDialog open onOpenChange={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Create & Mark Attendance' }));

    expect(await screen.findByText('Class is required')).toBeTruthy();
    await waitFor(() => expect(createAttendanceSession).not.toHaveBeenCalled());
  });
});
