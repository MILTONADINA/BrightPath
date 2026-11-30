/**
 * students-F1/8/20 portal half: the real StudentForm sends
 * date_of_birth_change_reason only when it changes a loaded date of birth,
 * refuses to submit a changed date without one, and shows the backend's typed
 * refusal on the field. The only fake is the transport (backendApi.patch).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import '@/i18n/config';

const patch = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { patch: (...a: unknown[]) => patch(...a) } }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));

import { StudentForm } from '@/components/students/StudentForm';
import { updateStudent } from '@/lib/api/students/core';

const ORG = '11111111-1111-4111-8111-111111111111';
const LOADED = {
  first_name: 'Amina',
  last_name: 'Otieno',
  gender: 'female' as const,
  date_of_birth: '2012-03-04',
  enrollment_date: '2024-01-15',
};

function mount() {
  return render(
    <StudentForm
      organizationId={ORG}
      defaultValues={LOADED}
      onCancel={vi.fn()}
      onSubmit={async (data) => { await updateStudent('s1', data); }}
    />,
  );
}

const dobInput = () => document.querySelector('input[type="date"]') as HTMLInputElement;
const reasonBox = () => screen.queryByLabelText(/reason for changing the date of birth/i);
const save = () => fireEvent.click(screen.getByRole('button', { name: /save student/i }));
const body = () => patch.mock.calls[0][1] as Record<string, unknown>;

describe('StudentForm date_of_birth_change_reason', () => {
  beforeEach(() => { cleanup(); patch.mockReset(); patch.mockResolvedValue({ data: { id: 's1' } }); });

  it('unchanged date: no reason field and nothing extra is sent', async () => {
    mount();
    expect(reasonBox()).toBeNull();
    save();
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(patch.mock.calls[0][0]).toBe('/students/s1');
    expect('date_of_birth_change_reason' in body()).toBe(false);
    expect(body().date_of_birth).toBe('2012-03-04');
  });

  it('changed date without a reason cannot be submitted', async () => {
    mount();
    fireEvent.change(dobInput(), { target: { value: '2012-03-05' } });
    expect(await screen.findByLabelText(/reason for changing the date of birth/i)).toBeTruthy();
    save();
    expect(await screen.findByText(/a reason is required when the date of birth changes/i)).toBeTruthy();
    expect(patch).not.toHaveBeenCalled();
    fireEvent.change(reasonBox() as HTMLElement, { target: { value: '   ' } });
    save();
    await screen.findByText(/a reason is required when the date of birth changes/i);
    expect(patch).not.toHaveBeenCalled();
  });

  it('changed date with a reason sends both, the reason trimmed and bounded at 500', async () => {
    mount();
    fireEvent.change(dobInput(), { target: { value: '2012-03-05' } });
    const box = (await screen.findByLabelText(/reason for changing the date of birth/i)) as HTMLTextAreaElement;
    expect(box.maxLength).toBe(500);
    fireEvent.change(box, { target: { value: '  birth certificate corrected  ' } });
    save();
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(body().date_of_birth).toBe('2012-03-05');
    expect(body().date_of_birth_change_reason).toBe('birth certificate corrected');
  });

  it('putting the date back removes the field and sends no reason', async () => {
    mount();
    fireEvent.change(dobInput(), { target: { value: '2012-03-05' } });
    fireEvent.change(await screen.findByLabelText(/reason for changing the date of birth/i), { target: { value: 'typo' } });
    fireEvent.change(dobInput(), { target: { value: '2012-03-04' } });
    await waitFor(() => expect(reasonBox()).toBeNull());
    save();
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect('date_of_birth_change_reason' in body()).toBe(false);
  });

  it('the backend refusal renders on the reason field, not as a generic error', async () => {
    patch.mockRejectedValueOnce({
      response: { status: 400, data: { error: { code: 'VALIDATION.FIELD_REQUIRED', message: 'date_of_birth_change_reason is required' } } },
    });
    mount();
    fireEvent.change(dobInput(), { target: { value: '2012-03-05' } });
    fireEvent.change(await screen.findByLabelText(/reason for changing the date of birth/i), { target: { value: 'fix' } });
    save();
    const message = await screen.findByText(/the reason is missing or not valid/i);
    const item = message.closest('.MuiFormControl-root');
    expect(item?.contains(reasonBox())).toBe(true);
  });
});
