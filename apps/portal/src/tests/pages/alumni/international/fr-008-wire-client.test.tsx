/**
 * FR-008 (BP-BLUEPRINT-0730-001): the portal wire client sends one intent per
 * attempt (Idempotency-Key = body intent_id), reads reconciliation without an
 * effect, bounds journey pages to 100, and discriminates server denials by
 * their stable error code.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { envelopeError, ORG_ID, INTENT_ID } from './international-test-utils';

const post = vi.fn();
const get = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...a: unknown[]) => post(...a), get: (...a: unknown[]) => get(...a) } }));

import {
  classifyAlumniInternationalError,
  initiateAlumniWire,
  listAlumniJourneys,
  reconcileAlumniWire,
} from '@/lib/api/alumni-international';

describe('FR-008 alumni international client', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
  });

  it('initiate sends the intent as both Idempotency-Key and body identity', async () => {
    post.mockResolvedValue({ data: {} });
    const input = {
      organization_id: ORG_ID,
      intent_id: INTENT_ID,
      country_code: 'GB',
      currency: 'GBP',
      account_ref: 'acct-1',
      amount_minor: '1000',
    };
    await initiateAlumniWire(input);
    expect(post).toHaveBeenCalledWith('/alumni/international/wires', input, {
      headers: { 'Idempotency-Key': INTENT_ID },
    });
  });

  it('reconcile is a GET of the original intent in the caller school', async () => {
    get.mockResolvedValue({ data: { intent_id: INTENT_ID } });
    await reconcileAlumniWire({ organization_id: ORG_ID, intent_id: INTENT_ID });
    expect(get).toHaveBeenCalledWith(`/alumni/international/wires/${INTENT_ID}`, {
      params: { organization_id: ORG_ID },
    });
    expect(post).not.toHaveBeenCalled();
  });

  it('journey pages are bounded to 100 and tolerate a partial payload', async () => {
    get.mockResolvedValue({ data: {} });
    const page = await listAlumniJourneys({ organization_id: ORG_ID, limit: 5000 });
    expect(get).toHaveBeenCalledWith('/alumni/journeys', {
      params: { organization_id: ORG_ID, limit: 100, after: undefined },
    });
    expect(page).toEqual({ data: [], claims_on_page: [], next_cursor: null });
  });

  it('classifies denials by code, keeping the bounded reasons', () => {
    const missing = classifyAlumniInternationalError(
      envelopeError(403, 'ALUMNI.WIRE.PREREQUISITE_MISSING', {
        intent_id: INTENT_ID,
        reasons: ['WIRE_SETTLEMENT_DISABLED', 'UNKNOWN_CURRENCY', 7],
      }),
    );
    expect(missing).toEqual({
      kind: 'prerequisite_missing',
      code: 'ALUMNI.WIRE.PREREQUISITE_MISSING',
      reasons: ['WIRE_SETTLEMENT_DISABLED', 'UNKNOWN_CURRENCY'],
    });
    expect(classifyAlumniInternationalError(envelopeError(403, 'ALUMNI.JOURNEY.NOT_ADMITTED')).kind).toBe('journey_not_admitted');
    expect(classifyAlumniInternationalError(envelopeError(404, 'RELEASE.OPERATION.DISABLED')).kind).toBe('disabled');
    expect(classifyAlumniInternationalError(envelopeError(404, 'RESOURCE.NOT_FOUND')).kind).toBe('not_found');
    expect(classifyAlumniInternationalError(envelopeError(403, 'OPERATION.NOT_PERMITTED')).kind).toBe('denied');
    expect(classifyAlumniInternationalError(envelopeError(500, 'INTERNAL_SERVER_ERROR')).kind).toBe('error');
    expect(classifyAlumniInternationalError(new Error('boom')).kind).toMatch(/^(error|offline)$/);
  });
});
