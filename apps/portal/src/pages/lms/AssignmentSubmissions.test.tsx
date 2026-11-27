/**
 * Feature 64 D4 portal anchor (BP-BLUEPRINT-0655-AC-001) and US-64.3 / US-64.4 page wiring.
 * Written, not run (owner order 2026-11-10: tests run after the whole platform is coded).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }) }));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import AssignmentSubmissions from './AssignmentSubmissions';
import { ExtensionRequestForm } from '@/components/lms/assignment-model/ExtensionRequestForm';
import type { LmsModelAssignment } from '@/lib/api/lmsAssignmentModel';

const ASSIGNMENT = '00000000-0000-4000-8000-00000000000a';
const ATTEMPT = '00000000-0000-4000-8000-00000000000c';

const attemptRow = {
  attemptId: ATTEMPT,
  attemptNo: 1,
  versionId: '00000000-0000-4000-8000-0000000000a1',
  versionNo: 2,
  maxScore: '20.00',
  outcome: 'COMMITTED',
  receiptAt: '2026-11-02T10:00:00.000Z',
  lateness: 'ON_TIME',
  files: [],
  latestResultId: '00000000-0000-4000-8000-0000000000r2',
  latestResultVersion: 2,
  learner: { studentRef: '00000000-0000-4000-8000-000000000008', displayName: 'Amina Okoro' },
};

/** v2 is the correction: published and delivered, not read. v1 stays as lineage with its own read. */
const resultHistory = {
  data: [
    {
      resultId: '00000000-0000-4000-8000-0000000000r2', resultVersion: 2, score: '18.50', feedback: 'Corrected total',
      state: 'PUBLISHED', supersedesId: '00000000-0000-4000-8000-0000000000r1', deliveryState: 'DELIVERED',
      readAt: null, createdAt: '2026-11-03T09:00:00.000Z',
    },
    {
      resultId: '00000000-0000-4000-8000-0000000000r1', resultVersion: 1, score: '17.00', feedback: 'Good work',
      state: 'SUPERSEDED', supersedesId: null, deliveryState: 'PROVIDER_ACCEPTED',
      readAt: '2026-11-02T12:00:00.000Z', createdAt: '2026-11-02T11:00:00.000Z',
    },
  ],
  nextCursor: null,
};

function renderPage(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function enterAssignment() {
  fireEvent.change(screen.getByLabelText('Assignment ID'), { target: { value: ASSIGNMENT } });
}

describe('AssignmentSubmissions', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });

  it('BP-BLUEPRINT-0655-AC-001: Result delivery, learner read and corrections stay separate', async () => {
    api.get.mockImplementation((url: string) => {
      if (url === `/assignments/${ASSIGNMENT}/attempts`) return Promise.resolve({ data: { data: [attemptRow], nextCursor: null } });
      if (url === `/assignments/submissions/${ATTEMPT}/results`) return Promise.resolve({ data: resultHistory });
      return Promise.reject(new Error(`unexpected GET ${url}`));
    });
    const view = renderPage(<AssignmentSubmissions />);
    enterAssignment();

    // The scoped grader list addresses the journey attempt, never the legacy submission.
    expect(await screen.findByText('Amina Okoro')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(`/assignments/${ASSIGNMENT}/attempts`, expect.objectContaining({ params: expect.objectContaining({ limit: 25 }) }));

    fireEvent.click(screen.getByRole('button', { name: 'Result history for Amina Okoro' }));
    const drawer = await screen.findByRole('region', { name: /Result history/ });

    // The correction is a new version; the earlier version remains as lineage.
    expect(await within(drawer).findByText('Version 2 (latest)')).toBeInTheDocument();
    expect(within(drawer).getByText('Version 1')).toBeInTheDocument();
    expect(within(drawer).getByText('Supersedes an earlier version.')).toBeInTheDocument();
    expect(within(drawer).getByText('Superseded')).toBeInTheDocument();
    expect(within(drawer).getByText('Mark: 18.50 / 20.00')).toBeInTheDocument();
    expect(within(drawer).getByText('Mark: 17.00 / 20.00')).toBeInTheDocument();

    // Delivery and learner read are separate fields: delivered is NOT shown as read.
    expect(within(drawer).getByText('Delivered')).toBeInTheDocument();
    expect(within(drawer).getByText('Not read yet')).toBeInTheDocument();
    // The earlier read stays attached to the earlier version; provider acceptance is not a read.
    expect(within(drawer).getByText('Accepted by provider')).toBeInTheDocument();
    expect(within(drawer).getByText('Read by learner')).toBeInTheDocument();

    // Viewing history never writes anything (no inferred read, no legacy grade/return call).
    expect(api.post).not.toHaveBeenCalled();
    expect(api.get.mock.calls.some(([url]) => String(url).includes('/grade'))).toBe(false);
    view.unmount();

    // A stale or unauthorized grader is denied without confirming the submission exists.
    api.get.mockReset();
    api.get.mockRejectedValue({ response: { status: 403, data: { error: { code: 'LMS.ASSIGNMENT.CAPABILITY_REQUIRED' } } } });
    renderPage(<AssignmentSubmissions />);
    enterAssignment();
    expect(await screen.findByText('You are not assigned to this class.')).toBeInTheDocument();
    expect(screen.queryByText('Amina Okoro')).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('US-64.4 mounts lateness facts; feature 65 extensions supersede the assignment policy', async () => {
    api.get.mockImplementation((url: string) => {
      if (url === `/assignments/${ASSIGNMENT}/attempts`) return Promise.resolve({ data: { data: [attemptRow], nextCursor: null } });
      if (url === `/assignments/lateness/${ATTEMPT}/facts`) return Promise.resolve({ data: { data: [], nextCursor: null } });
      return Promise.reject(new Error(`unexpected GET ${url}`));
    });
    renderPage(<AssignmentSubmissions />);
    enterAssignment();
    fireEvent.click(await screen.findByRole('button', { name: 'Lateness facts for Amina Okoro' }));
    expect(await screen.findByText('No lateness facts recorded yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close lateness facts' }));
    await waitFor(() => expect(document.body.querySelector('[role="dialog"]')).toBeNull());
    // Feature 65 FR-002: an extension supersedes the assignment policy;
    // it is not a per-learner grant from a grader row.
    expect(screen.queryByRole('button', { name: 'Grant extension for Amina Okoro' })).toBeNull();
    renderPage(<ExtensionRequestForm
      assignment={{ id: ASSIGNMENT, assignment_version: 2 } as LmsModelAssignment}
      current={null}
      onRecorded={vi.fn()}
    />);
    expect(screen.getByRole('heading', { name: 'Request extension/correction' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Record/ })).toBeDisabled();
  });

  it('US-64.3 offline shows the online-only state and requests nothing', () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    renderPage(<AssignmentSubmissions />);
    enterAssignment();
    expect(screen.getAllByText('You are offline').length).toBeGreaterThan(0);
    expect(api.get).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('US-64.3 shows error-with-retry for an unknown failure and retries on demand', async () => {
    let attemptReads = 0;
    api.get.mockImplementation((url: string) => {
      if (String(url).includes('/attempts')) {
        attemptReads += 1;
        if (attemptReads === 1) {
          const error = Object.assign(new Error('http'), {
            response: { status: 500, data: { error: { code: 'INTERNAL.UNEXPECTED' } } },
          });
          return Promise.resolve().then(() => {
            throw error;
          });
        }
      }
      return Promise.resolve({ data: { data: [], nextCursor: null } });
    });
    renderPage(<AssignmentSubmissions />);
    enterAssignment();
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByText('No submissions yet')).toBeInTheDocument());
  });
});
