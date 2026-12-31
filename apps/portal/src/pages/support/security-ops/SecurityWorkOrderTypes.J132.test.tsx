/**
 * AC-J132-2 (feature 33): the school's work-order type versions, with
 * publishing shown as not available and a failed read never shown as empty.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { apiError, keyset, renderSecurityOps } from './security-ops-test-utils';

const mockGet = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args), post: vi.fn() },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import {
  NAV_OPERATION_BINDINGS,
  opensRoute,
} from '@/components/navigation/capability-projection/navOperationBindings';
import SecurityWorkOrderTypes from './SecurityWorkOrderTypes';

const TYPE = {
  id: '77777777-7777-4777-8777-777777777777',
  type_code: 'electrical',
  version: 2,
  required_evidence_kinds: ['photo', 'sign_off'],
  created_at: '2026-11-12T08:00:00.000Z',
};

beforeEach(() => {
  mockGet.mockReset();
  mockGet.mockResolvedValue(keyset([TYPE]));
});

describe('J132 work-order types screen', () => {
  it('lists the versions and says publishing is not available, with no form', async () => {
    renderSecurityOps(<SecurityWorkOrderTypes />);
    expect(await screen.findByText('electrical, version 2')).toBeInTheDocument();
    expect(screen.getByText('Completion evidence: photo, sign_off')).toBeInTheDocument();
    expect(screen.getByTestId('publishing-unavailable')).toHaveTextContent(
      'Publishing a work-order type is not available. It is not yet decided who appoints',
    );
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(mockGet.mock.calls[0][0]).toBe('/security-ops/work-order-types');
  });

  it('says so when the school has published none', async () => {
    mockGet.mockResolvedValue(keyset([]));
    renderSecurityOps(<SecurityWorkOrderTypes />);
    expect(await screen.findByText('No work-order types have been published.')).toBeInTheDocument();
  });

  it('shows a failed read as a failure with a retry, never as empty', async () => {
    mockGet.mockRejectedValue(apiError(409, 'SECURITY.VERSION.STALE'));
    renderSecurityOps(<SecurityWorkOrderTypes />);
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByText('No work-order types have been published.')).not.toBeInTheDocument();
  });

  it('says the release does not offer it when the operation is disabled', async () => {
    mockGet.mockRejectedValue(apiError(404, 'RELEASE.OPERATION.DISABLED'));
    renderSecurityOps(<SecurityWorkOrderTypes />);
    expect(
      await screen.findByText("This is not available in your school's release."),
    ).toBeInTheDocument();
  });
});

describe('J132 menu entry', () => {
  const route = '/security/work-order-types';
  const opens = (id: string) => opensRoute(route, NAV_OPERATION_BINDINGS[route], new Set([id]));

  it('opens for a holder of the manage grant and for nobody else', () => {
    expect(opens('facility.workorder.manage')).toBe(true);
    expect(opens('facility.workorder.complete')).toBe(false);
  });
});
