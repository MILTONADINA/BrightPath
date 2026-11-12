/**
 * US-49.6 (BP-BLUEPRINT-0732-AC-001, BP-BLUEPRINT-0733-AC-001): populated
 * alumni screens and a donation prototype never claim completion or
 * availability; journeys show their connected-only or bounded cached mode;
 * offline is explicit and nothing is served from a cache as authority.
 */
import { describe, it, expect, vi } from 'vitest';
import { wrap, journeyPage, ORG_ID } from './international-test-utils';

let online = true;
const listAlumniJourneys = vi.fn();
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', organization_id: ORG_ID }, hasRole: () => true }),
}));
vi.mock('@/lib/api/alumni-international', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/alumni-international')>(
    '@/lib/api/alumni-international',
  );
  return { ...actual, listAlumniJourneys: (...a: unknown[]) => listAlumniJourneys(...a) };
});

import JourneyEvidence from '@/pages/alumni/international/JourneyEvidence';

describe('US-49.6 availability and completion claims follow real evidence', () => {
  it('Scenario: populated journey screens claim nothing complete or available', async () => {
    online = true;
    listAlumniJourneys.mockResolvedValue(journeyPage());
    const { findByTestId, container } = wrap(<JourneyEvidence />);
    await findByTestId('claim-PWA');
    expect(container.textContent).not.toMatch(/\b(complete|completed|available|launched|live)\b/i);
  });

  it('Scenario: per-journey mode is explicit and offline supplies no authority', () => {
    online = false;
    listAlumniJourneys.mockReset();
    const { getByTestId } = wrap(<JourneyEvidence />);
    expect(getByTestId('state-offline').textContent).toMatch(/Nothing is saved on this device/);
    expect(listAlumniJourneys).not.toHaveBeenCalled();
    online = true;
  });
});
