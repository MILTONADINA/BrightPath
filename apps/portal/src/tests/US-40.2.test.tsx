/**
 * Feature 40 US-40.2 independent test: submit an invalid form, then a payment
 * with an unknown provider outcome. Entries are kept, the first shows field
 * errors, the second offers "check status" and no charge-again retry.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn() } }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectTrigger: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectValue: ({ placeholder }: { placeholder?: string }) => <span>{placeholder}</span>,
  SelectContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

import { CreateGuardianDialog } from '@/pages/admin/CreateGuardianDialog';
import { describeFormError } from '@/components/ux/ux-form-errors';
import { ProviderOutcomePanel } from '@/components/ux/ProviderOutcomePanel';
import { unknownOutcomeFromError } from '@/components/ux/ux-provider-outcome';

describe('US-40.2 forms, errors and confirmations preserve work and intent', () => {
  it('an invalid form keeps every entry and shows the field error', () => {
    const entered = { first_name: 'Kwame', last_name: 'Mensah', phone_primary: '0244', email: 'kwame@', preferred_contact_method: 'sms' as const };
    const rejection = {
      response: { data: { error: { code: 'VALIDATION.FAILED', next_action: 'CORRECT_FIELDS', fields: [{ path: 'email', code: 'isEmail' }] } } },
    };
    const view = describeFormError(rejection, ['first_name', 'last_name', 'phone_primary', 'email']);
    render(
      <CreateGuardianDialog open onOpenChange={vi.fn()} guardian={entered as never} onGuardianChange={vi.fn()} onSubmit={vi.fn()} isPending={false} errorView={view} />,
    );
    expect(screen.getByLabelText(/Given name/)).toHaveValue('Kwame');
    expect(screen.getByLabelText(/Family name/)).toHaveValue('Mensah');
    expect(screen.getByLabelText(/Guardian email/)).toHaveValue('kwame@');
    expect(screen.getByText('Enter an email address in the form name@example.org.')).toBeInTheDocument();
    expect(screen.getByText(/everything else you entered is kept/)).toBeInTheDocument();
  });

  it('a payment with an unknown provider outcome offers only check status', async () => {
    const user = userEvent.setup();
    const outcome = unknownOutcomeFromError({ request: {}, code: 'ETIMEDOUT' }, 'pay-9');
    expect(outcome).toEqual({ reference: 'pay-9' });
    const check = vi.fn().mockResolvedValue('CONFIRMED');
    const onConfirmed = vi.fn();
    render(<ProviderOutcomePanel reference={outcome!.reference} onCheckStatus={check} onConfirmed={onConfirmed} />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Check status']);
    await user.click(screen.getByRole('button', { name: 'Check status' }));
    expect(check).toHaveBeenCalledWith('pay-9');
    expect(await screen.findByText('Confirmed. This was recorded.')).toBeInTheDocument();
    expect(onConfirmed).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /pay again|charge again|retry/i })).toBeNull();
  });
});
