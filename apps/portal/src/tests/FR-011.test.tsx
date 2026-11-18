/**
 * Feature 40 FR-011 (BP-UX-FORM-INPUT-001): autofill cannot select a role,
 * consent, payer/guardian link or destructive confirmation; required rules
 * are text (not colour); a DTO rejection keeps the input and names the field.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectTrigger: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectValue: ({ placeholder }: { placeholder?: string }) => <span>{placeholder}</span>,
  SelectContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' }, profile: { id: 'u1', tenant_id: 't1' } }) }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/consents/consentService', () => ({
  consentService: { hasConsent: vi.fn().mockResolvedValue(true), grantConsent: vi.fn(), revokeConsent: vi.fn() },
}));

import { autoCompleteFor } from '@/lib/ux/ux-contracts';
import { CreateGuardianDialog } from '@/pages/admin/CreateGuardianDialog';
import ConsentManagement from '@/pages/ConsentManagement';
import { DestructiveConfirmationDialog } from '@/components/ux/DestructiveConfirmationDialog';

const guardian = { first_name: 'Amina', last_name: '', phone_primary: '+254700000000', email: 'amina@example.org', preferred_contact_method: 'sms' as const };

describe('FR-011 autofill and required rules on staff forms', () => {
  it('guardian form uses a guardian-scoped email token, distinct from payer, and text required markers', () => {
    render(
      <CreateGuardianDialog
        open
        onOpenChange={vi.fn()}
        guardian={guardian as never}
        onGuardianChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />,
    );
    const email = screen.getByLabelText(/Guardian email/);
    expect(email).toHaveAttribute('autocomplete', 'section-guardian email');
    expect(autoCompleteFor('guardian_email')).not.toBe(autoCompleteFor('payer_email'));
    expect(screen.getByText('Phone (Primary) (required)')).toBeInTheDocument();
    expect(screen.getByText(/Fields marked \(required\) must be filled in/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Family name \(optional\)/)).toHaveAttribute('autocomplete', 'family-name');
  });

  it('a DTO rejection keeps the entered value and names the field', () => {
    render(
      <CreateGuardianDialog
        open
        onOpenChange={vi.fn()}
        guardian={guardian as never}
        onGuardianChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        errorView={{ envelope: null, fieldErrors: { email: 'Enter an email address in the form name@example.org.' }, otherFields: [], summary: 'Some details need another look.' }}
      />,
    );
    expect(screen.getByLabelText(/Guardian email/)).toHaveValue('amina@example.org');
    expect(screen.getByLabelText(/Guardian email/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter an email address in the form name@example.org.')).toBeInTheDocument();
  });

  it('consent switches sit in a form that turns autofill off', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <ConsentManagement />
      </QueryClientProvider>,
    );
    await screen.findByText('Email');
    const form = container.querySelector('form');
    expect(form).not.toBeNull();
    expect(form).toHaveAttribute('autocomplete', 'off');
    expect(await screen.findAllByText('On')).not.toHaveLength(0); // state is text, not colour alone
  });

  it('the destructive confirmation literal is never autofilled', () => {
    render(<DestructiveConfirmationDialog open subjectLabel="1 student: Tesfaye" effectLabel="Delete student records" onClose={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.getByLabelText(/Type DELETE to confirm/)).toHaveAttribute('autocomplete', 'off');
  });
});
