/**
 * FR-008 (BP-UX-STATUS-CORRECTION-001) on alumni in-kind contributions:
 * "Correct with reason" posts to POST /alumni/contributions/:id/corrections
 * with exactly the CorrectInKindDto fields (intent_id, reason,
 * custody_outcome, expected_version) and an Idempotency-Key. Monetary
 * donation rows, an unbound operation or an unadmitted one get no action.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InKindAcceptanceCorrection } from './InKindAcceptanceCorrection';
import {
  IN_KIND_CORRECTION_OPERATION_ID,
  correctableInKindFrom,
  inKindAfterCorrection,
} from './inKindCorrectionPayload';

const admitted = new Set<string>();
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (id: string | null | undefined) => (id ? admitted.has(id) : false),
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

const OP = 'test.alumni.inkind.correct';
const FAMILY = '44444444-4444-4444-8444-444444444444';
const row = { id: FAMILY, acceptance_version: 1, custody_outcome: 'received', state: 'CUSTODY_CONFIRMED' };
const acceptance = correctableInKindFrom(row, 'Class of 2010')!;

describe('FR-008 in-kind correct with reason', () => {
  beforeEach(() => admitted.clear());

  it('monetary donation rows are not correctable here', () => {
    expect(correctableInKindFrom({ id: FAMILY, amount: '100.00', currency: 'KES', donation_type: 'cash' })).toBeNull();
    expect(correctableInKindFrom({ ...row, state: 'OFFERED' })).toBeNull();
  });

  it('renders nothing by default (no catalogue operation id) or when unadmitted', () => {
    expect(IN_KIND_CORRECTION_OPERATION_ID).toBeNull();
    admitted.add(OP);
    const { rerender } = render(<InKindAcceptanceCorrection acceptance={acceptance} />);
    expect(screen.queryByRole('button', { name: 'Correct with reason' })).toBeNull();
    admitted.clear();
    rerender(<InKindAcceptanceCorrection acceptance={acceptance} operationId={OP} />);
    expect(screen.queryByRole('button', { name: 'Correct with reason' })).toBeNull();
  });

  it('sends only the DTO fields, with the shown version as the compare-and-swap base', async () => {
    admitted.add(OP);
    const post = vi.fn().mockResolvedValue({
      data: { id: FAMILY, acceptance_version: 2, corrects_version: 1, state: 'CORRECTED', custody_outcome: 'partially_received' },
    });
    const user = userEvent.setup();
    render(<InKindAcceptanceCorrection acceptance={acceptance} operationId={OP} http={{ post }} />);
    await user.click(screen.getByRole('button', { name: 'Correct with reason' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('combobox', { name: 'Actual custody outcome' }));
    await user.click(await screen.findByRole('option', { name: 'Partly received' }));
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Reason for correction/ }), {
      target: { value: 'Only half the books arrived' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/alumni/contributions/${FAMILY}/corrections`);
    expect(Object.keys(body).sort()).toEqual(['custody_outcome', 'expected_version', 'intent_id', 'reason']);
    expect(body).toMatchObject({ custody_outcome: 'partially_received', expected_version: 1 });
    expect(config.headers['Idempotency-Key']).toEqual(expect.any(String));
    await waitFor(() => expect(within(dialog).getByTestId('correction-committed')).toBeInTheDocument());
    expect(within(dialog).queryByRole('button', { name: /undo/i })).toBeNull();
  });

  it('advances the base only on a proven newer version', () => {
    expect(inKindAfterCorrection(acceptance, { id: FAMILY, acceptance_version: 1, custody_outcome: 'received' })).toBeNull();
    expect(inKindAfterCorrection(acceptance, { id: 'other', acceptance_version: 2, custody_outcome: 'received' })).toBeNull();
    expect(inKindAfterCorrection(acceptance, { id: FAMILY, acceptance_version: 2, custody_outcome: 'not_received' })?.acceptanceVersion).toBe(2);
  });
});
