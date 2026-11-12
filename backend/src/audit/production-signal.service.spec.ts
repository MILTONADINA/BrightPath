import { ProductionSignalService } from './production-signal.service';
import {
  admitSignalLabels,
  PRODUCTION_SIGNAL_CATALOGUE,
  signalCardinalityBound,
  signalCatalogueGaps,
  valueLooksSensitive,
} from './production-signal-catalogue.helper';

describe('FR-011 redacted, bounded production signals with owner and runbook', () => {
  it('FR-011 the catalogue covers every required category with an owner and runbook', () => {
    expect(signalCatalogueGaps()).toEqual([]);
    expect(signalCatalogueGaps([])).toContain('category:latency');
    for (const signal of PRODUCTION_SIGNAL_CATALOGUE) {
      expect(signalCardinalityBound(signal)).toBeLessThanOrEqual(64);
    }
  });

  it('FR-011 refuses unknown signals, unknown labels and identifier-shaped values', () => {
    expect(admitSignalLabels('nope', {})).toBeNull();
    expect(
      admitSignalLabels('provider_callback_total', {
        operation: 'other',
        outcome: 'rejected',
        tenant: 'x',
      }),
    ).toBeNull();
    expect(
      admitSignalLabels('provider_callback_total', {
        operation: 'tenant-123',
        outcome: 'rejected',
      }),
    ).toBeNull();
    expect(
      admitSignalLabels('provider_callback_total', { operation: 'other' }),
    ).toBeNull();
    expect(
      admitSignalLabels('provider_callback_total', {
        operation: 'other',
        outcome: 'rejected',
      }),
    ).toEqual({
      operation: 'other',
      outcome: 'rejected',
    });
  });

  it('FR-011 flags emails, IPs, tokens, phones, payloads and exception text (canary scan)', () => {
    for (const canary of [
      'a@b.co',
      '10.1.2.3',
      'fe80::1:2',
      'eyJhbGciOiJIUzI1NiJ9',
      '+254 700 000 000',
      '{"x":1}',
      'TypeError: boom',
    ]) {
      expect(valueLooksSensitive(canary)).toBe(true);
    }
    expect(valueLooksSensitive('rejected')).toBe(false);
  });

  it('FR-011 the snapshot carries aggregates only and counts refused emissions', () => {
    const svc = new ProductionSignalService();
    expect(
      svc.record('provider_callback_total', {
        operation: 'other',
        outcome: 'rejected',
      }),
    ).toBe(true);
    expect(
      svc.record('provider_callback_total', {
        operation: 'other',
        outcome: 'rejected',
      }),
    ).toBe(true);
    expect(
      svc.record('provider_callback_total', {
        operation: 'a@b.co',
        outcome: 'rejected',
      }),
    ).toBe(false);
    expect(svc.record('quota_store_error_total', {}, Number.NaN)).toBe(false);
    const snap = svc.snapshot();
    expect(snap.refused_total).toBe(2);
    expect(snap.signals).toEqual([
      expect.objectContaining({
        name: 'provider_callback_total',
        count: 2,
        owner: expect.any(String),
        runbook: 'Callback signature failures',
      }),
    ]);
    expect(JSON.stringify(snap)).not.toMatch(/@/);
  });
});
