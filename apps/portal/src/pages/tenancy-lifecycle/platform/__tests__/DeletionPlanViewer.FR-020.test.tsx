/**
 * FR-020 (BP-TENANT-DELETE-001, LB-06-F12): in FIRST_SCHOOL_PORTAL_V1 plan
 * execution is not enabled. The Execute action is disabled, its copy explains
 * retain-and-restrict, nothing calls /execute, and the screen never says
 * "deleted" even after a plan is shown.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) },
}));

import DeletionPlanViewer, { EXECUTE_DISABLED_COPY } from '../DeletionPlanViewer';
import { platformRefusalMessage } from '../platform-lifecycle-shared';
import { PLAN_ID, TENANT_ID, refusal, renderWithClient } from './render-helpers';

describe('FR-020 deletion execution disabled at launch', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('shows Execute disabled with the retain-and-restrict explanation', () => {
    renderWithClient(<DeletionPlanViewer tenantId={TENANT_ID} />);
    const execute = screen.getByRole('button', { name: 'Execute plan' });
    expect(execute).toBeDisabled();
    expect(execute).toHaveAttribute('aria-describedby', 'deletion-plan-execute-disabled');
    expect(screen.getByText(EXECUTE_DISABLED_COPY)).toBeInTheDocument();
    expect(EXECUTE_DISABLED_COPY).toMatch(/retained and restricted/);
    expect(EXECUTE_DISABLED_COPY).toMatch(/export its data/);
  });

  it('never calls execute and never says "deleted", even with a purge-planned item', async () => {
    mockPost.mockResolvedValue({
      data: {
        id: PLAN_ID, tenant_id: TENANT_ID, jurisdiction: 'KE', state: 'dry_run', purge_permitted: true,
        policy_ref: 'RET-1', policy_version: '1', holds_status: 'known', version: 1,
        items: [{ id: 'i1', data_class: 'messages', store: 'database', planned_action: 'purge', outcome: 'not_started', hold_ref: null, irreversible_omission: null, attempts: 0 }],
      },
    });
    const { container } = renderWithClient(<DeletionPlanViewer tenantId={TENANT_ID} />);
    fireEvent.change(screen.getByLabelText(/Reason for the dry run/), { target: { value: 'Preview' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create dry-run plan' }));
    expect(await screen.findByText('Would be removed (not enabled)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Execute plan' }));
    expect(mockPost.mock.calls.every(([path]) => !String(path).endsWith('/execute'))).toBe(true);
    expect(container.textContent ?? '').not.toMatch(/\bdeleted\b/i);
  });

  it('maps the server disabled-operation code to neutral copy', () => {
    expect(platformRefusalMessage(refusal('RELEASE.OPERATION.DISABLED', 404))).toBe(
      'This operation is not enabled in the current release.',
    );
  });
});
