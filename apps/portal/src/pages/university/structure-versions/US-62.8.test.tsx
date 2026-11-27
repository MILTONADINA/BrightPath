// Spec: features/feature-62-institution-model.md US-62.8 — Screen Requirements
// "Staff allocation / appointments": the form shows "This does not grant access"
// and links to the grant screen; refusals are shown by error code.
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const post = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: vi.fn(), post: (...a: unknown[]) => post(...a) },
}));

import { AppointmentForm } from './AppointmentForm';

const renderForm = () =>
  render(
    <MemoryRouter>
      <AppointmentForm organizationId="school-a" />
    </MemoryRouter>,
  );

describe('US-62.8 appointments are facts, not access', () => {
  it('says the appointment does not grant access and links to the grant screen', () => {
    renderForm();
    expect(screen.getByText(/This does not grant access/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'access grants screen' })).toHaveAttribute('href', '/admin/users-roles');
  });

  it('a missing qualification is shown as such, and success never claims access', async () => {
    post.mockRejectedValueOnce({ response: { status: 422, data: { code: 'TERTIARY.OFFICE.QUALIFICATION_MISSING' } } });
    renderForm();
    await userEvent.type(screen.getByLabelText('Published faculty version'), 'fv-1');
    await userEvent.type(screen.getByLabelText('Staff member'), 'staff-1');
    await userEvent.type(screen.getByLabelText('Starts'), '2026-12-01T09:00');
    await userEvent.click(screen.getByRole('button', { name: 'Record appointment' }));
    expect(await screen.findByText('The office policy does not confirm the required qualification.')).toBeInTheDocument();

    post.mockResolvedValueOnce({ data: { id: 'a1', authority_effect: 'none' } });
    await userEvent.click(screen.getByRole('button', { name: 'Record appointment' }));
    expect(await screen.findByText('Appointment recorded. No access was granted.')).toBeInTheDocument();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const body = post.mock.calls[1][1];
    expect(body).toMatchObject({ organization_id: 'school-a', office_code: 'DEAN', unit_kind: 'faculty', staff_id: 'staff-1' });
    expect(Object.keys(body).filter((k) => /grant|role|permission/i.test(k))).toEqual([]);
  });
});
