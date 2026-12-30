import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import { AssessmentWorkflowComments } from '@/pages/grades/AssessmentWorkflowComments';
import type { GradeReviewRecord } from '@/lib/api/academic-publication/grade-reviews';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const review: GradeReviewRecord = {
  id: 'rev-1',
  kind: 'MODERATION',
  outcome: 'CUSTOM_OUTCOME',
  reviewer_id: 'user-9',
  reviewer_name: null,
  note: null,
  conflict_declared: true,
  base_version: 3,
  result_version_id: null,
  decided_at: '2026-05-01T10:00:00.000Z',
};

describe('AssessmentWorkflowComments', () => {
  it('renders nothing when there are no reviews and no legacy comments', () => {
    const { container } = wrap(<AssessmentWorkflowComments />);
    expect(container.innerHTML).toBe('');
  });

  it('shows a review with its kind, reviewer id fallback, decided version, conflict flag and no-note text', () => {
    const { getByText, getByTestId } = wrap(<AssessmentWorkflowComments reviews={[review]} />);
    expect(getByText('Reviewer notes')).toBeTruthy();
    const note = getByTestId('reviewer-note-rev-1');
    expect(note.textContent).toContain('Moderation: CUSTOM_OUTCOME');
    expect(getByTestId('reviewer-provenance').textContent).toBe('user-9');
    expect(note.textContent).toContain('decided version 3');
    expect(note.textContent).toContain('conflict declared');
    expect(note.textContent).toContain('No note recorded.');
  });

  it('shows only the legacy comments that are present, under their labels', () => {
    const { getByText, queryByText } = wrap(
      <AssessmentWorkflowComments hodComments="Check Q4 marks" releaseComments="Approved for release" />,
    );
    expect(getByText('HOD Comments')).toBeTruthy();
    expect(getByText('Check Q4 marks')).toBeTruthy();
    expect(getByText('Release Comments')).toBeTruthy();
    expect(getByText('Approved for release')).toBeTruthy();
    expect(queryByText('Exam Officer Comments')).toBeNull();
  });
});
