import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useParentalConsent', () => ({
  useParentalConsent: () => ({ data: [], isLoading: false, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false })
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ ...props }: any) => <div data-testid="checkbox" {...props} />
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import { ConsentDialog } from '@/pages/parent/ConsentDialog';
import type { ConsentRecordWithStudent } from '@/hooks/useParentalConsent';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const consentTypes = [
  { key: 'photo', title: 'Photo Consent', description: 'Allow photos', required: false },
  { key: 'data', title: 'Data Sharing', description: 'Share data', required: true }
];

describe('ConsentDialog', () => {
  it('submits every consent type for the student with its current grant, then closes', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();
    const granted: ConsentRecordWithStudent = {
      id: 'c1', student_id: 's1', parent_id: 'u1', consent_type: 'data', granted: true, document_version: 'v1',
    };
    const { getByText, queryByText } = wrap(
      <ConsentDialog
        open={true}
        onOpenChange={onOpenChange}
        studentId="s1"
        studentName="Jane Doe"
        currentConsents={[granted]}
        consentTypes={consentTypes}
        onSubmit={onSubmit}
        isLoading={false}
      />
    );
    expect(queryByText(/Required consents must be granted/i)).toBeNull();
    fireEvent.click(getByText('Save Preferences'));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onSubmit).toHaveBeenCalledWith([
      { student_id: 's1', consent_type: 'photo', granted: false },
      { student_id: 's1', consent_type: 'data', granted: true },
    ]);
  });

  it('renders dialog with student name in title when open', () => {
    const { getByText } = wrap(
      <ConsentDialog
        open={true}
        onOpenChange={vi.fn()}
        studentId="s1"
        studentName="Jane Doe"
        currentConsents={[]}
        consentTypes={consentTypes}
        onSubmit={vi.fn()}
        isLoading={false}
      />
    );
    expect(getByText('Consent Preferences for Jane Doe')).toBeTruthy();
  });

  it('renders consent type items', () => {
    const { getByText } = wrap(
      <ConsentDialog
        open={true}
        onOpenChange={vi.fn()}
        studentId="s1"
        studentName="Jane Doe"
        currentConsents={[]}
        consentTypes={consentTypes}
        onSubmit={vi.fn()}
        isLoading={false}
      />
    );
    expect(getByText('Photo Consent')).toBeTruthy();
    expect(getByText('Data Sharing')).toBeTruthy();
  });

  it('shows required badge for required consent types', () => {
    const { getAllByTestId } = wrap(
      <ConsentDialog
        open={true}
        onOpenChange={vi.fn()}
        studentId="s1"
        studentName="Jane Doe"
        currentConsents={[]}
        consentTypes={consentTypes}
        onSubmit={vi.fn()}
        isLoading={false}
      />
    );
    expect(getAllByTestId('badge').length).toBeGreaterThan(0);
  });

  it('renders cancel and save buttons', () => {
    const { getAllByTestId } = wrap(
      <ConsentDialog
        open={true}
        onOpenChange={vi.fn()}
        studentId="s1"
        studentName="Jane Doe"
        currentConsents={[]}
        consentTypes={consentTypes}
        onSubmit={vi.fn()}
        isLoading={false}
      />
    );
    expect(getAllByTestId('button').length).toBeGreaterThan(1);
  });

  it('re-syncs consent state when currentConsents changes after mount', () => {
    // Regression: the consent-sync side effect must re-run when inputs change,
    // not only on first mount (was a misused useState lazy initializer that
    // never re-ran). Observed via the "required consents missing" alert, which
    // reflects the synced `consents` state for the required 'data' type.
    const grantedRequired = [
      { student_id: 's1', consent_type: 'data', granted: true } as any,
    ];
    const { queryByText, rerender } = wrap(
      <ConsentDialog
        open={true}
        onOpenChange={vi.fn()}
        studentId="s1"
        studentName="Jane Doe"
        currentConsents={[]}
        consentTypes={consentTypes}
        onSubmit={vi.fn()}
        isLoading={false}
      />
    );
    // Required 'data' consent not granted -> warning alert is shown.
    expect(queryByText(/Required consents must be granted/i)).toBeTruthy();

    // The granted consents arrive after mount -> effect must re-run and grant
    // the required 'data' type, clearing the warning alert.
    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ConsentDialog
            open={true}
            onOpenChange={vi.fn()}
            studentId="s1"
            studentName="Jane Doe"
            currentConsents={grantedRequired}
            consentTypes={consentTypes}
            onSubmit={vi.fn()}
            isLoading={false}
          />
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(queryByText(/Required consents must be granted/i)).toBeNull();
  });
});
