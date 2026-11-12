/**
 * US-04.9 / FR-016 (BP-PRODUCT-ANALYTICS-001): optional product analytics stay
 * disabled and non-blocking in the portal.
 * BP-ANALYTICS-EVENT-AC-001: disabled analytics emit no event or identifier and
 * never change the user outcome, including on a backend or provider failure.
 *
 * - lib/posthog.ts is a hard no-op (OWNER-TELEMETRY-001 Option A): no network,
 *   no storage write, no cookie, no provider import.
 * - AnalyticsService sends no non-onboarding event over the network, never
 *   throws when the backend or any provider fails, and never changes what the
 *   caller returns.
 *
 * NOTE: AnalyticsService forwards "onboarding*" events to the NestJS endpoint
 * POST /organization/onboarding-event. That call records authoritative product
 * state (onboarding progression), not optional analytics; it is asserted here
 * only to prove it goes to the backend boundary and nowhere else, and that its
 * failure is swallowed. It is out of scope for the FR-016 analytics kill switch.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as posthog from '@/lib/posthog';
import { AnalyticsService } from '@/lib/analytics/AnalyticsService';

const mockPost = vi.fn();
const mockGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: (...a: unknown[]) => mockPost(...a), get: (...a: unknown[]) => mockGet(...a) },
}));

const PII = {
  email: 'learner@example.org',
  phone: '+254700000000',
  student_name: 'A Minor Learner',
  date_of_birth: '2015-01-01',
};

interface NetworkSpies {
  fetch: ReturnType<typeof vi.fn>;
  beacon: ReturnType<typeof vi.fn>;
  xhrOpen: ReturnType<typeof vi.spyOn>;
  xhrSend: ReturnType<typeof vi.spyOn>;
}

let net: NetworkSpies;
let originalBeacon: PropertyDescriptor | undefined;

function storageSnapshot() {
  const dump = (s: Storage) => {
    const out: Record<string, string | null> = {};
    for (let i = 0; i < s.length; i += 1) {
      const key = s.key(i) as string;
      out[key] = s.getItem(key);
    }
    return out;
  };
  return { local: dump(window.localStorage), session: dump(window.sessionStorage), cookie: document.cookie };
}

function expectNoNetwork() {
  expect(net.fetch).not.toHaveBeenCalled();
  expect(net.beacon).not.toHaveBeenCalled();
  expect(net.xhrOpen).not.toHaveBeenCalled();
  expect(net.xhrSend).not.toHaveBeenCalled();
}

beforeEach(() => {
  mockPost.mockReset();
  mockGet.mockReset();
  net = {
    fetch: vi.fn(() => Promise.reject(new Error('fetch must not be called'))),
    beacon: vi.fn(() => true),
    xhrOpen: vi.spyOn(XMLHttpRequest.prototype, 'open'),
    xhrSend: vi.spyOn(XMLHttpRequest.prototype, 'send'),
  };
  vi.stubGlobal('fetch', net.fetch);
  originalBeacon = Object.getOwnPropertyDescriptor(window.navigator, 'sendBeacon');
  Object.defineProperty(window.navigator, 'sendBeacon', { configurable: true, value: net.beacon });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (originalBeacon) Object.defineProperty(window.navigator, 'sendBeacon', originalBeacon);
  else delete (window.navigator as unknown as Record<string, unknown>).sendBeacon;
});

describe('BPA-ADMISSIONS D4 US-04.9 portal product analytics disabled', () => {
  describe('lib/posthog.ts', () => {
    it('imports no analytics provider and holds no key or host', () => {
      const source = readFileSync(fileURLToPath(new URL('../../lib/posthog.ts', import.meta.url)), 'utf8');
      expect(source).not.toMatch(/^\s*import\s/m);
      expect(source).not.toMatch(/require\(/);
      expect(source).not.toMatch(/posthog-js|VITE_POSTHOG|https?:\/\//i);
    });

    it('every export is a no-op: returns nothing, sends nothing, stores nothing', () => {
      const before = storageSnapshot();
      expect(posthog.trackEvent('admissions.decision.recorded', { ...PII, score: 91 })).toBeUndefined();
      expect(posthog.trackPageView('/admissions/applications/x/review')).toBeUndefined();
      expect(posthog.identify('user-1', { email: PII.email })).toBeUndefined();
      expect(posthog.setTenant('tenant-1', { name: 'A School' })).toBeUndefined();
      expect(posthog.reset()).toBeUndefined();
      expectNoNetwork();
      expect(storageSnapshot()).toEqual(before);
    });

    it('stays silent offline and on repeated calls (no queued replay)', () => {
      const online = vi.spyOn(Navigator.prototype, 'onLine', 'get').mockReturnValue(false);
      const before = storageSnapshot();
      for (let i = 0; i < 5; i += 1) posthog.trackEvent('retry.event', { attempt: i });
      online.mockReturnValue(true);
      window.dispatchEvent(new Event('online'));
      expectNoNetwork();
      expect(storageSnapshot()).toEqual(before);
    });
  });

  describe('AnalyticsService', () => {
    it.each([
      ['admissions.decision.recorded'],
      ['system.error'],
      ['performance.metric'],
      ['lead.captured'],
    ])('sends the non-onboarding event %s over no network path', async (name) => {
      const service = new AnalyticsService();
      await expect(service.trackEvent(name, { ...PII }, { tenantId: 't-1', correlationId: 'c-1' })).resolves.toBeUndefined();
      expect(mockPost).not.toHaveBeenCalled();
      expect(mockGet).not.toHaveBeenCalled();
      expectNoNetwork();
    });

    it('sends nothing for trackError and trackPerformance', async () => {
      const service = new AnalyticsService();
      await service.trackError(new Error('boom'), { email: PII.email });
      await service.trackPerformance('admissions.review.render', 120);
      expect(mockPost).not.toHaveBeenCalled();
      expectNoNetwork();
    });

    it('routes the onboarding call only to the NestJS endpoint (authoritative state, not analytics)', async () => {
      mockPost.mockResolvedValue({ data: {} });
      const service = new AnalyticsService();
      await service.trackOnboardingStepCompleted('school-profile', 1000, 0, 'c-1');
      expect(mockPost).toHaveBeenCalledTimes(1);
      expect(mockPost.mock.calls[0][0]).toBe('/organization/onboarding-event');
      expectNoNetwork();
    });

    it('never throws when the backend onboarding call fails', async () => {
      mockPost.mockRejectedValue(Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }));
      const service = new AnalyticsService();
      await expect(service.trackOnboardingStarted('school_admin', 'c-1', 'signup')).resolves.toBeUndefined();
      await expect(service.trackEvent('onboarding.step.completed', { step: 'x' })).resolves.toBeUndefined();
    });

    it('never throws and never changes the caller outcome when the provider fails', async () => {
      vi.resetModules();
      vi.doMock('@/lib/posthog', () => ({
        trackEvent: () => { throw new Error('provider outage'); },
        trackPageView: () => { throw new Error('provider outage'); },
        identify: () => { throw new Error('provider outage'); },
        reset: () => { throw new Error('provider outage'); },
        setTenant: () => { throw new Error('provider outage'); },
      }));
      try {
        const { AnalyticsService: Isolated } = await import('@/lib/analytics/AnalyticsService');
        const service = new Isolated();
        const saveDecision = async () => {
          await service.trackEvent('admissions.decision.recorded', { outcome: 'ADMIT' });
          return 'saved';
        };
        await expect(saveDecision()).resolves.toBe('saved');
        await expect(service.trackError('x')).resolves.toBeUndefined();
        expectNoNetwork();
      } finally {
        vi.doUnmock('@/lib/posthog');
        vi.resetModules();
      }
    });

    it('does not change the caller outcome when both the backend and the network are down', async () => {
      mockPost.mockRejectedValue(new Error('backend down'));
      const service = new AnalyticsService();
      const completeStep = async () => {
        await service.trackOnboardingCompleted(5000, 0, 'c-1');
        await service.trackEvent('dashboard.viewed');
        return { ok: true };
      };
      await expect(completeStep()).resolves.toEqual({ ok: true });
    });
  });
});
