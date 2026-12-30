/**
 * FR-009 (BP-SECURITY-OPERATION-PRIVACY-001): security operations never
 * replace physical access control, evacuation or emergency authority. Every
 * screen states it in its UI copy, no screen or status is named as an
 * emergency control, and no shipped copy claims physical completion.
 */
import type { ComponentType } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { COMPLETION_LANGUAGE, keyset, renderSecurityOps } from './security-ops-test-utils';
import { SECURITY_OPS_UI_COPY } from './security-ops-shared';
import { containsSecurityCompletionClaim } from '@/components/security/SecurityManualProcedurePanel.helpers';

const mockGet = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args), post: vi.fn() },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import SecurityVisitorRegister from './SecurityVisitorRegister';
import SecurityRoundsOverview from './SecurityRoundsOverview';
import { ROUND_STATE_COPY } from './SecurityRoundsOverview.helpers';
import SecurityIncidentReview from './SecurityIncidentReview';
import SecurityWorkOrders from './SecurityWorkOrders';
import { SITE_SAFETY_COPY, WORK_ORDER_STATUS_COPY } from './SecurityWorkOrders.helpers';

const NOT_AN_EMERGENCY_CONTROL =
  "BrightPath records what staff did. It does not open doors, control access, run an evacuation or replace your school's physical entry, evacuation and emergency procedures.";

const PAGES: [string, ComponentType][] = [
  ['Visitor register', SecurityVisitorRegister],
  ['Rounds overview', SecurityRoundsOverview],
  ['Incident review', SecurityIncidentReview],
  ['Work orders', SecurityWorkOrders],
];

beforeEach(() => {
  mockGet.mockReset();
  mockGet.mockImplementation((path: string) =>
    path === '/security-ops/incidents'
      ? Promise.resolve({ data: { success: true, data: [], meta: {} } })
      : Promise.resolve(keyset([])),
  );
});

describe('FR-009 not an emergency or access control', () => {
  it.each(PAGES)('%s states that BrightPath replaces no physical procedure', async (title, Page) => {
    renderSecurityOps(<Page />);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByText(NOT_AN_EMERGENCY_CONTROL)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 }).textContent).not.toMatch(/emergency|evacuation|lockdown|access control/i);
  });

  it.each(PAGES)('%s live view carries no completion claim', async (_title, Page) => {
    renderSecurityOps(<Page />);
    await screen.findByTestId('security-ops-empty');
    expect(document.body.textContent ?? '').not.toMatch(COMPLETION_LANGUAGE);
  });

  it('no shipped status, badge or notice copy claims completion or names an emergency control', () => {
    const copy = [
      ...Object.values(SECURITY_OPS_UI_COPY),
      ...Object.values(ROUND_STATE_COPY),
      ...Object.values(WORK_ORDER_STATUS_COPY),
      ...Object.values(SITE_SAFETY_COPY),
    ];
    for (const text of copy) {
      expect(containsSecurityCompletionClaim(text), text).toBe(false);
      expect(text, text).not.toMatch(/emergency control|evacuation complete|all clear/i);
    }
  });
});
