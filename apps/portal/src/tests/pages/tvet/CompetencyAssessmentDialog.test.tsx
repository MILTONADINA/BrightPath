import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 't1', hasRole: () => true, profile: { id: 'u1', tenant_id: 't1' } }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: (props: any) => <span data-testid="selectvalue" {...props} />
}));

import { CompetencyAssessmentDialog } from '@/pages/tvet/CompetencyAssessmentDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// Feature 91 (FR-006, FR-008): the dialog owns the attempt and component-outcome
// flow itself, so it takes only open/onOpenChange. The legacy theory/practical
// form (formData, units, onSubmit, isPending) and its Save Assessment button
// are gone.
describe('CompetencyAssessmentDialog', () => {
  it('renders no dialog while closed', () => {
    const { queryByTestId, queryAllByRole } = wrap(
      <CompetencyAssessmentDialog open={false} onOpenChange={vi.fn()} />
    );
    expect(queryByTestId('dialog')).toBeNull();
    expect(queryAllByRole('dialog')).toHaveLength(0);
  });

  it('renders dialog content when open', () => {
    const { getAllByRole } = wrap(
      <CompetencyAssessmentDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getAllByRole('dialog').length).toBeGreaterThan(0);
  });

  it('no longer renders the legacy theory/practical Save Assessment form (FR-006)', () => {
    const { queryAllByTestId } = wrap(
      <CompetencyAssessmentDialog open={true} onOpenChange={vi.fn()} />
    );
    const legacySave = queryAllByTestId('button').find((b) => b.textContent === 'Save Assessment');
    expect(legacySave).toBeUndefined();
  });
});
