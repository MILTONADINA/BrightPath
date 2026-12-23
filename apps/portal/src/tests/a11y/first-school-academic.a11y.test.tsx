import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AssessmentPolicyManager from '@/pages/academic/AssessmentPolicyManager';
import AssessmentDefinitionForm from '@/pages/academic/AssessmentDefinitionForm';
import { GradeLifecycleReviewPanel } from '@/components/grades/lifecycle-review/GradeLifecycleReviewPanel';
import { CorrectGradeDialog } from '@/components/grades/lifecycle-publication/CorrectGradeDialog';
import { WithdrawGradeDialog } from '@/components/grades/lifecycle-publication/WithdrawGradeDialog';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-publication';
import { assignments, policies } from '../unsaved-input/academic-fixtures';
import { mountGuarded, reviewItem } from '../unsaved-input/guard-test-helper';
import { expectFocusNotSuppressed, reachedByTab, wcagAxe } from './g56-helpers';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }) }));

beforeEach(() => {
  api.get.mockReset().mockImplementation((path: string) => Promise.resolve({ data: {
    items: path.includes('review-queue') ? [reviewItem] : path.includes('assignments') ? assignments : policies,
    policy: { id: 'policy-1', version: 1, moderation_required: true },
    next_cursor: null,
  } }));
});

function show(element: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return mountGuarded(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
}

const version: GradeVersionView = { ...reviewItem.version, state: 'PUBLISHED', source: 'PORTAL' };

describe('enabled academic screens automated accessibility', () => {
  it('/academic/assessment-policies populated form and validation feedback', async () => {
    const { container } = show(<AssessmentPolicyManager />);
    const input = await screen.findByLabelText('Required weight total');
    expect(await wcagAxe(container)).toHaveNoViolations();
    expect(await reachedByTab(input)).toBe(true);
    expectFocusNotSuppressed(input);
    fireEvent.click(screen.getByRole('button', { name: 'Review new version' }));
    expect(screen.getByLabelText('Required weight total')).toHaveAttribute('aria-invalid', 'true');
    expect(await wcagAxe(container)).toHaveNoViolations();
  });

  it('/academic/assessment-definitions populated definition form', async () => {
    const { container } = show(<AssessmentDefinitionForm />);
    const input = await screen.findByLabelText('Component');
    expect(await wcagAxe(container)).toHaveNoViolations();
    expect(await reachedByTab(input)).toBe(true);
    expectFocusNotSuppressed(input);
  });

  it('/grades/assessment/:id moderation form is labelled and keyboard reachable', async () => {
    const { container } = show(<GradeLifecycleReviewPanel assessmentId="assessment-1" />);
    const input = await screen.findByLabelText(/Reviewer note/);
    expect(await wcagAxe(container)).toHaveNoViolations();
    expect(await reachedByTab(input)).toBe(true);
    expectFocusNotSuppressed(input);
  });

  it('/grades/assessment/:id approval and denial feedback', async () => {
    api.get.mockResolvedValue({ data: {
      items: [{ ...reviewItem, actor_is_preparer: true, version: { ...reviewItem.version, state: 'MODERATED' } }],
      policy: { id: 'policy-1', version: 1, moderation_required: true }, next_cursor: null,
    } });
    const { container } = show(<GradeLifecycleReviewPanel assessmentId="assessment-1" />);
    expect(await screen.findByTestId('approval-blocked-reason')).toBeInTheDocument();
    expect(await wcagAxe(container)).toHaveNoViolations();
  });

  for (const name of ['correction', 'withdrawal']) {
    it(`/grades/manager ${name} dialog and nested unsaved warning`, async () => {
      const { baseElement } = show(name === 'correction'
        ? <CorrectGradeDialog open version={version} onClose={vi.fn()} onCorrected={vi.fn()} />
        : <WithdrawGradeDialog open version={version} onClose={vi.fn()} onWithdrawn={vi.fn()} />);
      expect(await wcagAxe(baseElement)).toHaveNoViolations();
      const reason = screen.getByLabelText(name === 'correction' ? /Reason for correction/ : /Reason for withdrawal/);
      expect(await reachedByTab(reason)).toBe(true);
      expectFocusNotSuppressed(reason);
      fireEvent.change(reason, { target: { value: 'Draft reason' } });
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      const stay = await screen.findByRole('button', { name: 'Stay on this page' });
      expect(stay).toHaveFocus();
      expect(await wcagAxe(baseElement)).toHaveNoViolations();
    });
  }
});
