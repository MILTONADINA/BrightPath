/**
 * US-49.4 (BP-BLUEPRINT-0729-AC-001, BP-BLUEPRINT-0730-AC-001): a responsive
 * portal is never shown as mobile, native, PWA, M-Pesa, SMS or WhatsApp
 * evidence; with international chapters allowed, transfers stay unavailable
 * and chapter consent is never shown as wire authority, while reconciliation
 * of a prior intent stays reachable.
 */
import { describe, it, expect, vi } from 'vitest';
import { wrap, journeyPage, ORG_ID } from './international-test-utils';

const listAlumniJourneys = vi.fn();
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', organization_id: ORG_ID }, hasRole: () => true }),
}));
vi.mock('@/lib/api/alumni-international', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/alumni-international')>(
    '@/lib/api/alumni-international',
  );
  return {
    ...actual,
    listAlumniJourneys: (...a: unknown[]) => listAlumniJourneys(...a),
    initiateAlumniWire: vi.fn(),
    reconcileAlumniWire: vi.fn(),
  };
});

import JourneyEvidence from '@/pages/alumni/international/JourneyEvidence';
import InternationalTransfers from '@/pages/alumni/international/InternationalTransfers';

describe('US-49.4 mobile and provider claims need exact journey and provider evidence', () => {
  it('Scenario: mobile-ready claim because the portal is responsive is refused', async () => {
    listAlumniJourneys.mockResolvedValue(journeyPage());
    const { findByTestId, getByTestId, container } = wrap(<JourneyEvidence />);
    await findByTestId('claim-MOBILE_READY');
    for (const claim of ['MOBILE_READY', 'NATIVE', 'PWA', 'MPESA_DONATION', 'SMS_REMINDER', 'WHATSAPP_LINK']) {
      expect(getByTestId(`claim-${claim}`).textContent).toContain('Not evidenced');
    }
    expect(getByTestId('claim-NATIVE').textContent).toMatch(/No alumni journey is admitted for native or PWA/);
    expect(getByTestId('claim-SMS_REMINDER').textContent).toMatch(/No payment, SMS, WhatsApp or push provider is approved/);
    expect(container.textContent).not.toMatch(/mobile[- ]ready\b/i);
  });

  it('Scenario: international chapters allowed, then a wire: unavailable, no authority from chapters, reconciliation kept', () => {
    const utils = wrap(<InternationalTransfers />);
    expect(utils.getByText('International transfers are not available')).toBeTruthy();
    expect(utils.getByTestId('wire-prerequisites').textContent).toMatch(/do not give authority for a transfer/);
    expect(utils.queryByRole('button', { name: /initiate|send|start/i })).toBeNull();
    expect(utils.getByRole('button', { name: 'Look up attempt' })).toBeTruthy();
  });
});
