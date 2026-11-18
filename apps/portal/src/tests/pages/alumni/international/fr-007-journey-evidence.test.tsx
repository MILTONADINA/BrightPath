/**
 * FR-007 (BP-BLUEPRINT-0729-001) / US-49.4: the journey evidence page never
 * claims mobile readiness because the portal is responsive, and every
 * native/PWA/M-Pesa/SMS/WhatsApp claim follows evidence records.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { waitFor } from '@testing-library/react';
import { wrap, envelopeError, journeyPage, ORG_ID } from './international-test-utils';

let online = true;
let profile: Record<string, unknown> | null = { id: 'u1', organization_id: ORG_ID };
const listAlumniJourneys = vi.fn();

vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile, hasRole: (r: string) => r === 'admin' }),
}));
vi.mock('@/lib/api/alumni-international', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/alumni-international')>(
    '@/lib/api/alumni-international',
  );
  return { ...actual, listAlumniJourneys: (...a: unknown[]) => listAlumniJourneys(...a) };
});

import JourneyEvidence from '@/pages/alumni/international/JourneyEvidence';

const MOBILE_READY_TEXT = /mobile[- ]ready\b/i;

describe('FR-007 journey evidence', () => {
  beforeEach(() => {
    online = true;
    profile = { id: 'u1', organization_id: ORG_ID };
    listAlumniJourneys.mockReset();
  });

  it('lists admitted journeys and provider evidence status without any mobile-ready claim', async () => {
    listAlumniJourneys.mockResolvedValue(journeyPage());
    const { findByTestId, getByTestId, container } = wrap(<JourneyEvidence />);
    await findByTestId('journey-aaaaaaaa-0000-4000-8000-000000000001');
    expect(listAlumniJourneys).toHaveBeenCalledWith(
      expect.objectContaining({ organization_id: ORG_ID, limit: 25 }),
    );
    expect(getByTestId('responsive-not-evidence').textContent).toMatch(/not evidence/i);
    for (const claim of ['MPESA_DONATION', 'SMS_REMINDER', 'WHATSAPP_LINK', 'NATIVE', 'PWA']) {
      expect(getByTestId(`claim-${claim}`).textContent).toContain('Not evidenced');
    }
    expect(getByTestId('claim-MPESA_DONATION').textContent).toMatch(/Merchant evidence missing \(alumni-directory\)/);
    expect(container.textContent).toContain('FIRST_SCHOOL_PORTAL_V1');
    expect(container.textContent).not.toMatch(MOBILE_READY_TEXT);
  });

  it('never shows the mobile readiness claim as met, even if a server row said supported', async () => {
    const page = journeyPage();
    page.claims_on_page = page.claims_on_page.map((c) =>
      c.claim === 'MOBILE_READY' ? { ...c, supported: true, reasons: [] } : c,
    );
    listAlumniJourneys.mockResolvedValue(page);
    const { findByTestId, container } = wrap(<JourneyEvidence />);
    const row = await findByTestId('claim-MOBILE_READY');
    expect(row.textContent).toContain('Not evidenced');
    expect(row.textContent).not.toContain('Evidenced ');
    expect(container.textContent).not.toMatch(MOBILE_READY_TEXT);
  });

  it('shows the effective mode chosen by the server per journey', async () => {
    listAlumniJourneys.mockResolvedValue(journeyPage());
    const { findByTestId } = wrap(<JourneyEvidence />);
    const events = await findByTestId('journey-aaaaaaaa-0000-4000-8000-000000000002');
    expect(events.textContent).toContain('Signed cached projection (bounded)');
    expect(events.textContent).toContain('Connected only');
    expect(events.textContent).toContain('Not admitted');
  });

  it('keeps loading, empty, denied, disabled and error states distinct', async () => {
    listAlumniJourneys.mockReturnValue(new Promise(() => undefined));
    const loading = wrap(<JourneyEvidence />);
    expect(loading.getByTestId('state-loading')).toBeTruthy();
    loading.unmount();

    listAlumniJourneys.mockResolvedValue(journeyPage({ data: [] }));
    const empty = wrap(<JourneyEvidence />);
    await empty.findByTestId('state-empty');
    empty.unmount();

    listAlumniJourneys.mockRejectedValue(envelopeError(403, 'OPERATION.NOT_PERMITTED'));
    const denied = wrap(<JourneyEvidence />);
    await denied.findByTestId('state-denied');
    expect(denied.queryByTestId('state-error')).toBeNull();
    denied.unmount();

    listAlumniJourneys.mockRejectedValue(envelopeError(404, 'RELEASE.OPERATION.DISABLED'));
    const disabled = wrap(<JourneyEvidence />);
    await disabled.findByTestId('state-disabled');
    disabled.unmount();

    listAlumniJourneys.mockRejectedValue(envelopeError(403, 'ALUMNI.JOURNEY.NOT_ADMITTED'));
    const notAdmitted = wrap(<JourneyEvidence />);
    await notAdmitted.findByTestId('state-not-admitted');
    notAdmitted.unmount();

    listAlumniJourneys.mockRejectedValue(envelopeError(500, 'INTERNAL_SERVER_ERROR'));
    const failed = wrap(<JourneyEvidence />);
    await failed.findByTestId('state-error');
    expect(failed.queryByTestId('state-empty')).toBeNull();
  });

  it('without a school scope it is denied and asks the server nothing', async () => {
    profile = { id: 'u1' };
    const { findByTestId } = wrap(<JourneyEvidence />);
    await findByTestId('state-denied');
    await waitFor(() => expect(listAlumniJourneys).not.toHaveBeenCalled());
  });
});
