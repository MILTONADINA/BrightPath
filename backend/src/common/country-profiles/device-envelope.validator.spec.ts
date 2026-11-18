import {
  DEVICE_MEASUREMENT_DIMENSIONS,
  LIGHTHOUSE_SLOW_4G,
  isDeviceMeasurementDimension,
  isNoBetterThanSlow4G,
  validateDeviceEnvelope,
} from './device-envelope.validator';

const SLOW = {
  label: 'Slow 4G',
  rtt_ms: 150,
  downlink_kbps: 1600,
  uplink_kbps: 600,
};

function envelope(): Record<string, any> {
  return {
    device: {
      model: 'Fixture A03',
      ram_gb: 3,
      obtainable_in_country: true,
      country_code: 'KE',
    },
    network_profile: { ...SLOW },
    thresholds: DEVICE_MEASUREMENT_DIMENSIONS.map((dimension) => ({
      dimension,
      limit: 100,
      unit: 'ms',
    })),
    measurements: DEVICE_MEASUREMENT_DIMENSIONS.map((dimension) => ({
      dimension,
      value: 50,
      unit: 'ms',
      device_model: 'Fixture A03',
      network: { ...SLOW },
      evidence_ref: `evidence/${dimension}.json`,
    })),
    image_bound_kb: 200,
    background_denied_run: {
      device_model: 'Fixture A03',
      background_work_denied: true,
      foreground_recovery_passed: true,
      evidence_ref: 'evidence/bg.json',
    },
  };
}
const reasons = (fn: (e: Record<string, any>) => void) => {
  const e = envelope();
  fn(e);
  return [...validateDeviceEnvelope(e).reasons];
};

describe('network helpers', () => {
  it('is no better than Slow 4G only when every axis is at least as bad', () => {
    expect(isNoBetterThanSlow4G({ ...SLOW })).toBe(true);
    expect(
      isNoBetterThanSlow4G({
        label: 'edge',
        rtt_ms: LIGHTHOUSE_SLOW_4G.rtt_ms,
        downlink_kbps: LIGHTHOUSE_SLOW_4G.downlink_kbps,
        uplink_kbps: LIGHTHOUSE_SLOW_4G.uplink_kbps,
      }),
    ).toBe(true);
    expect(isNoBetterThanSlow4G({ ...SLOW, rtt_ms: 149 })).toBe(false);
    expect(isNoBetterThanSlow4G({ ...SLOW, downlink_kbps: 1700 })).toBe(false);
    expect(isNoBetterThanSlow4G({ ...SLOW, uplink_kbps: 676 })).toBe(false);
  });
  it('knows the six measurement dimensions only', () => {
    expect(DEVICE_MEASUREMENT_DIMENSIONS).toHaveLength(6);
    expect(isDeviceMeasurementDimension('BATTERY')).toBe(true);
    expect(isDeviceMeasurementDimension('battery')).toBe(false);
    expect(isDeviceMeasurementDimension(1)).toBe(false);
  });
});

describe('validateDeviceEnvelope', () => {
  it('freezes the budget only when every dimension was measured on the selected device', () => {
    const v = validateDeviceEnvelope(envelope());
    expect(v).toEqual({ frozen: true, reasons: [] });
    expect(Object.isFrozen(v)).toBe(true);
  });
  it.each([null, undefined, 'x', 7, []])('refuses a non-object %p', (input) => {
    expect(validateDeviceEnvelope(input)).toEqual({
      frozen: false,
      reasons: ['ENVELOPE_NOT_AN_OBJECT'],
    });
  });

  describe('device', () => {
    it('needs a named device', () => {
      expect(reasons((e) => delete e.device)).toContain('DEVICE_MISSING');
      expect(reasons((e) => (e.device.model = ''))).toContain('DEVICE_MISSING');
    });
    it('RAM must be a positive number no larger than 3 GB', () => {
      expect(reasons((e) => (e.device.ram_gb = 'lots'))).toContain(
        'DEVICE_RAM_INVALID',
      );
      expect(reasons((e) => (e.device.ram_gb = 0))).toContain(
        'DEVICE_RAM_INVALID',
      );
      expect(reasons((e) => (e.device.ram_gb = 3.1))).toContain(
        'DEVICE_RAM_ABOVE_3_GB',
      );
      expect(reasons((e) => (e.device.ram_gb = 2))).toEqual([]);
    });
    it('must be obtainable in an African catalogue country', () => {
      expect(
        reasons((e) => (e.device.obtainable_in_country = false)),
      ).toContain('DEVICE_NOT_OBTAINABLE_IN_COUNTRY');
      expect(
        reasons((e) => (e.device.obtainable_in_country = 'yes')),
      ).toContain('DEVICE_NOT_OBTAINABLE_IN_COUNTRY');
      expect(reasons((e) => (e.device.country_code = 'US'))).toContain(
        'DEVICE_NOT_OBTAINABLE_IN_COUNTRY',
      );
    });
    it('without a device nothing can count as measured on it', () => {
      const r = reasons((e) => delete e.device);
      expect(r).toContain('MEASUREMENT_NOT_ON_SELECTED_DEVICE');
      expect(r).toContain('MEASUREMENT_MISSING');
      expect(r).toContain('BACKGROUND_DENIED_RUN_NOT_ON_SELECTED_DEVICE');
    });
  });

  describe('network profile', () => {
    it('must be well formed and no better than Slow 4G', () => {
      for (const bad of [
        null,
        { ...SLOW, label: '' },
        { ...SLOW, rtt_ms: 0 },
        { ...SLOW, downlink_kbps: 'fast' },
        { ...SLOW, uplink_kbps: -1 },
      ]) {
        expect(reasons((e) => (e.network_profile = bad))).toContain(
          'NETWORK_PROFILE_INVALID',
        );
      }
      expect(
        reasons((e) => (e.network_profile = { ...SLOW, rtt_ms: 40 })),
      ).toContain('NETWORK_BETTER_THAN_SLOW_4G');
    });
  });

  describe('thresholds', () => {
    it('are required for every dimension and well formed', () => {
      expect(reasons((e) => (e.thresholds = e.thresholds.slice(1)))).toContain(
        'THRESHOLD_MISSING',
      );
      expect(reasons((e) => delete e.thresholds)).toContain(
        'THRESHOLD_MISSING',
      );
      for (const bad of [
        'x',
        { dimension: 'SPEED', limit: 1, unit: 'ms' },
        { dimension: 'STARTUP', limit: 0, unit: 'ms' },
        { dimension: 'STARTUP', limit: 1, unit: '' },
      ]) {
        expect(reasons((e) => e.thresholds.push(bad))).toContain(
          'THRESHOLD_MALFORMED',
        );
      }
    });
  });

  describe('measurements', () => {
    it('refuse malformed entries', () => {
      expect(reasons((e) => e.measurements.push('x'))).toContain(
        'MEASUREMENT_MALFORMED',
      );
      const bads: Array<(m: Record<string, any>) => void> = [
        (m) => (m.dimension = 'SPEED'),
        (m) => (m.value = '5'),
        (m) => (m.value = NaN),
        (m) => (m.value = Infinity),
        (m) => (m.value = -1),
        (m) => (m.unit = ''),
        (m) => (m.device_model = ''),
        (m) => (m.evidence_ref = ''),
        (m) => (m.network = null),
      ];
      for (const bad of bads) {
        expect(reasons((e) => bad(e.measurements[0]))).toContain(
          'MEASUREMENT_MALFORMED',
        );
      }
    });
    it('a measurement on another device or on a faster network does not count', () => {
      const other = reasons(
        (e) => (e.measurements[0].device_model = 'Flagship X'),
      );
      expect(other).toEqual(
        expect.arrayContaining([
          'MEASUREMENT_NOT_ON_SELECTED_DEVICE',
          'MEASUREMENT_MISSING',
        ]),
      );
      const fast = reasons(
        (e) => (e.measurements[1].network = { ...SLOW, rtt_ms: 20 }),
      );
      expect(fast).toEqual(
        expect.arrayContaining([
          'MEASUREMENT_NETWORK_BETTER_THAN_SLOW_4G',
          'MEASUREMENT_MISSING',
        ]),
      );
    });
    it('every dimension must be present', () => {
      expect(
        reasons((e) => (e.measurements = e.measurements.slice(1))),
      ).toContain('MEASUREMENT_MISSING');
      expect(reasons((e) => delete e.measurements)).toContain(
        'MEASUREMENT_MISSING',
      );
    });
    it('a unit that differs from the threshold is refused, but still counts as measured', () => {
      const r = reasons((e) => (e.measurements[0].unit = 's'));
      expect(r).toContain('MEASUREMENT_UNIT_MISMATCH');
      expect(r).not.toContain('MEASUREMENT_MISSING');
    });
  });

  it('image size must be bounded by a positive number', () => {
    for (const v of [null, 0, -5, 'big']) {
      expect(reasons((e) => (e.image_bound_kb = v))).toContain(
        'IMAGES_UNBOUNDED',
      );
    }
  });

  describe('foreground recovery with background work denied', () => {
    it('is required and must carry evidence', () => {
      expect(reasons((e) => (e.background_denied_run = null))).toContain(
        'BACKGROUND_DENIED_RUN_MISSING',
      );
      expect(
        reasons((e) => (e.background_denied_run.evidence_ref = '')),
      ).toContain('BACKGROUND_DENIED_RUN_MISSING');
    });
    it('must be on the selected device, with background work actually denied and recovery passed', () => {
      expect(
        reasons((e) => (e.background_denied_run.device_model = 'Other')),
      ).toContain('BACKGROUND_DENIED_RUN_NOT_ON_SELECTED_DEVICE');
      expect(
        reasons(
          (e) => (e.background_denied_run.background_work_denied = false),
        ),
      ).toContain('BACKGROUND_WORK_NOT_DENIED');
      expect(
        reasons(
          (e) => (e.background_denied_run.background_work_denied = 'true'),
        ),
      ).toContain('BACKGROUND_WORK_NOT_DENIED');
      expect(
        reasons(
          (e) => (e.background_denied_run.foreground_recovery_passed = false),
        ),
      ).toContain('FOREGROUND_RECOVERY_FAILED');
    });
  });
});
