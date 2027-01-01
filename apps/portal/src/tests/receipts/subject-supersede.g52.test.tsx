/**
 * G5.2 / INV-VERIFY-191, feature 24 (J050): the subject supersede. No answer, a
 * 5xx or a 408 is an unknown outcome, a coded refusal is a refusal, and all of
 * them keep the intent of that exact content until the content changes.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SubjectSupersedeAction } from '@/pages/settings/locale-policy/LocaleTransitionActions';

const api = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: () => true,
}));

const LABEL = 'Supersede subject MAT';
const row = { id: '00000000-0000-4000-8000-000000000001', code: 'MAT', name: 'Mathematics', curriculum_version: '1',
  schema_variant_id: '00000000-0000-4000-8000-000000000002', version_no: 1 };
const answered = (status: number, data: unknown = {}) =>
  Object.assign(new Error('http'), { isAxiosError: true, response: { status, data, headers: {} } });
const sent = () => api.request.mock.calls.map(([config]) => config.data.intent_id as string);

function open() {
  render(<SubjectSupersedeAction row={row as never} organizationId="school-a" online
    variants={[{ id: row.schema_variant_id, name: 'CBC', version: '1' }]} />);
}
const press = async (name: string, count: number) => {
  fireEvent.click(await screen.findByRole('button', { name }));
  await waitFor(() => expect(api.request).toHaveBeenCalledTimes(count));
};

describe('subject supersede receipts (G5.2)', () => {
  beforeEach(() => { api.request.mockReset(); });

  it.each([
    ['a 503', answered(503), `Check ${LABEL}`],
    ['a 408', answered(408), `Check ${LABEL}`],
    ['no answer', Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' }), `Check ${LABEL}`],
    ['a coded 409', answered(409, { error: { code: 'LOCALE.LIFECYCLE.STALE_BASE' } }), `Confirm ${LABEL}`],
  ])('after %s the same content is sent with the same intent and nothing reads as saved', async (_name, failure, retry) => {
    api.request.mockRejectedValue(failure);
    open();
    fireEvent.click(await screen.findByRole('button', { name: LABEL }));
    fireEvent.change(screen.getByLabelText('New effective from (YYYY-MM-DD)'), { target: { value: '2027-02-01' } });
    await press(`Confirm ${LABEL}`, 1);
    await press(retry, 2);
    expect(sent()[1]).toBe(sent()[0]);
    expect(api.request.mock.calls[1][0].headers['Idempotency-Key']).toBe(sent()[0]);
    expect(screen.queryByText(/confirmed \(/)).toBeNull();
  });
});
