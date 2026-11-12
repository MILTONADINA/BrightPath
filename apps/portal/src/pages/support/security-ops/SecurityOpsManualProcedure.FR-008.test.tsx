/**
 * FR-008 (BP-SECURITY-OPERATION-PRIVACY-001): when connectivity or a backend
 * dependency is unavailable, every security-ops screen pins the approved
 * manual procedure and reports nothing as complete, in any status, badge,
 * summary or notice. A save that cannot reach the server keeps the input.
 */
import type { ComponentType } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import {
  COMPLETION_LANGUAGE,
  apiError,
  keyset,
  networkError,
  renderSecurityOps,
} from './security-ops-test-utils';
import { classifySecurityOpsFailure } from './security-ops-shared';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

import SecurityVisitorRegister from './SecurityVisitorRegister';
import SecurityRoundsOverview from './SecurityRoundsOverview';
import SecurityIncidentReview from './SecurityIncidentReview';
import SecurityWorkOrders from './SecurityWorkOrders';

const MANUAL = "The app cannot confirm this. Follow your school's manual procedure.";
const PAGES: [string, ComponentType][] = [
  ['Visitor register', SecurityVisitorRegister],
  ['Rounds overview', SecurityRoundsOverview],
  ['Incident review', SecurityIncidentReview],
  ['Work orders', SecurityWorkOrders],
];

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  online.value = true;
});

describe('FR-008 manual procedure on outage', () => {
  it.each(PAGES)('%s: offline pins the manual procedure and shows no records', async (_name, Page) => {
    online.value = false;
    mockGet.mockResolvedValue(keyset([]));
    renderSecurityOps(<Page />);
    expect(await screen.findByText(MANUAL)).toBeInTheDocument();
    expect(screen.getByTestId('security-ops-offline-banner')).toHaveTextContent('queues nothing');
    expect(screen.queryByTestId('security-ops-empty')).toBeNull();
    expect(document.body.textContent ?? '').not.toMatch(COMPLETION_LANGUAGE);
  });

  it.each(PAGES)('%s: an unreachable backend pins the manual procedure', async (_name, Page) => {
    mockGet.mockRejectedValue(networkError());
    renderSecurityOps(<Page />);
    expect(await screen.findByText(MANUAL)).toBeInTheDocument();
    expect(screen.getByTestId('security-ops-offline-banner')).toHaveTextContent('cannot reach the server');
    expect(document.body.textContent ?? '').not.toMatch(COMPLETION_LANGUAGE);
  });

  it.each(PAGES)('%s: an unavailable release authority (503) pins the manual procedure', async (_name, Page) => {
    mockGet.mockRejectedValue(apiError(503, 'RELEASE_AUTHORITY_UNAVAILABLE'));
    renderSecurityOps(<Page />);
    expect(await screen.findByText(MANUAL)).toBeInTheDocument();
  });

  it('a visitor save that cannot reach the server pins the procedure and keeps the input', async () => {
    mockGet.mockResolvedValue(keyset([]));
    mockPost.mockRejectedValue(networkError());
    renderSecurityOps(<SecurityVisitorRegister />);
    await screen.findByTestId('security-ops-empty');
    fireEvent.change(screen.getByLabelText(/Visitor name/), { target: { value: 'Esi Owusu' } });
    fireEvent.change(screen.getByLabelText(/Purpose of visit/), { target: { value: 'Delivery' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record entry' }));
    expect(await screen.findByTestId('security-ops-save-unreachable')).toHaveTextContent(MANUAL);
    expect(screen.getByLabelText(/Visitor name/)).toHaveValue('Esi Owusu');
    expect(document.body.textContent ?? '').not.toMatch(COMPLETION_LANGUAGE);
  });

  it('classifies failures by code first, never treating an outage as a denial', () => {
    expect(classifySecurityOpsFailure(networkError())).toBe('unreachable');
    expect(classifySecurityOpsFailure(apiError(503, 'RELEASE_AUTHORITY_UNAVAILABLE'))).toBe('unreachable');
    expect(classifySecurityOpsFailure(apiError(500, 'INTERNAL'))).toBe('unreachable');
    expect(classifySecurityOpsFailure(apiError(403, 'SECURITY.CAPABILITY.REQUIRED'))).toBe('denied');
    expect(classifySecurityOpsFailure(apiError(404, 'SECURITY.RECORD.NOT_FOUND'))).toBe('denied');
    expect(classifySecurityOpsFailure(apiError(404, 'SECURITY.INCIDENT.ACCESS_ENDED'))).toBe('access_ended');
    expect(classifySecurityOpsFailure(apiError(422, 'SECURITY.VISITOR.IDENTITY_REQUIRED'))).toBe('refused');
  });
});
