/**
 * US-93.1 (BP-BLUEPRINT-0487-AC-001): no family label activates another
 * operation. The portal shows a control only for the exact catalogue id the
 * server admitted; SaaS, account/identity and release-control operations are
 * listed as separate atomic entries in the read-only release viewer, and the
 * operator Reactivate control stays absent under a SaaS family label.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import { backendApi } from '@/lib/api/backendApi';
import { isOperationAdmitted, pageParams, PROTOTYPE_OPERATIONS } from '@/lib/api/saas-lifecycle';
import ReleaseOperationsViewer from '@/pages/platform/saas-lifecycle/ReleaseOperationsViewer';
import SaasSubscriptionConsole from '@/pages/platform/saas-lifecycle/SaasSubscriptionConsole';
import { renderWithClient } from './saas-lifecycle-test-utils';

const op = (id: string, group: string, enabled: boolean, path: string | null) => ({
  catalogue_operation_id: id,
  group,
  requirement_id: 'BP-SAAS-CANCEL-001',
  acceptance_id: 'BP-SAAS-CANCEL-AC-001',
  method: 'POST',
  path,
  enabled,
  refusals: enabled ? [] : ['NOT_IN_PROFILE'],
});

describe('US-93.1 distinct atomic operations (BP-BLUEPRINT-0487-AC-001)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('admits only an exact catalogue id, never a family label, prefix, wildcard, plan string or role', () => {
    const labels = ['saas', 'SAAS', 'saas.*', '*', 'saas.subscription', 'plan:enterprise', 'platform_admin', 'feature_flag:saas'];
    for (const target of ['account.identity.link', 'release.activation.apply', 'saas.subscription.cancel']) {
      expect(isOperationAdmitted(labels, target)).toBe(false);
    }
    expect(isOperationAdmitted(['saas.subscription.cancel'], 'saas.subscription.cancel')).toBe(true);
    // Admitting a SaaS operation confers nothing on account or release operations.
    expect(isOperationAdmitted(['saas.subscription.cancel'], 'account.identity.link')).toBe(false);
    expect(isOperationAdmitted(['saas.subscription.cancel'], 'release.activation.apply')).toBe(false);
  });

  it('never admits a prototype operation, even when listed exactly', () => {
    expect(PROTOTYPE_OPERATIONS.length).toBeGreaterThan(0);
    for (const prototype of PROTOTYPE_OPERATIONS) {
      expect(isOperationAdmitted([prototype], prototype)).toBe(false);
    }
  });

  it('bounds every list request to at most 100 rows', () => {
    expect(pageParams({ limit: 5000 }).limit).toBe(100);
    expect(pageParams({ limit: 0 }).limit).toBe(1);
    expect(pageParams().limit).toBe(25);
  });

  it('the release viewer lists each group as separate atomic operations with text state', async () => {
    vi.mocked(backendApi.get).mockResolvedValue({
      data: {
        profile_id: 'FIRST_SCHOOL_PORTAL_V1',
        data: [
          op('saas.subscription.cancel', 'SAAS', true, '/subscription/cancellations'),
          op('account.identity.link', 'ACCOUNT_IDENTITY', false, null),
          op('release.activation.apply', 'RELEASE_CONTROL', false, null),
        ],
        next_cursor: null,
      },
    } as never);
    renderWithClient(<ReleaseOperationsViewer />);
    const table = await screen.findByRole('table', { name: 'Release operations' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText('SaaS lifecycle')).toBeTruthy();
    expect(within(rows[0]).getByText('Enabled')).toBeTruthy();
    expect(within(rows[1]).getByText('Account and identity')).toBeTruthy();
    expect(within(rows[1]).getByText('Disabled')).toBeTruthy();
    expect(within(rows[2]).getByText('Release control')).toBeTruthy();
    expect(within(rows[2]).getByText('Disabled')).toBeTruthy();
    expect(backendApi.get).toHaveBeenCalledWith('/platform/release/operations', { params: { limit: 100 } });
    // Read-only: no write control on the page.
    expect(screen.queryByRole('button', { name: /enable|disable|activate/i })).toBeNull();
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('the operator Reactivate control is absent under a SaaS family label and present for the exact id', async () => {
    const row = {
      subscription_id: '7f1c2a0e-3333-4c6b-9a55-000000000003',
      tenant_id: 't-1',
      tenant_name: 'Test School',
      status: 'cancelled',
      version: 4,
      timezone: 'Africa/Nairobi',
      current_term_no: 2,
      current_period_end: '2026-10-01T00:00:00.000Z',
      next_term_no: 3,
    };
    vi.mocked(backendApi.get).mockResolvedValue({
      data: { data: [row], next_cursor: null, admitted_operations: ['saas', 'saas.subscription'] },
    } as never);
    const first = renderWithClient(<SaasSubscriptionConsole />);
    await screen.findByRole('table', { name: 'Renewals due' });
    expect(screen.queryByRole('button', { name: /reactivate/i })).toBeNull();
    first.unmount();

    vi.mocked(backendApi.get).mockResolvedValue({
      data: { data: [row], next_cursor: null, admitted_operations: ['saas.subscription.reactivate'] },
    } as never);
    renderWithClient(<SaasSubscriptionConsole />);
    expect(await screen.findByRole('button', { name: 'Reactivate Test School' })).toBeTruthy();
  });
});
