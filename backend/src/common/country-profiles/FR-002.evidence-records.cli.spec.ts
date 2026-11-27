/**
 * FR-002 (BP-DEVICE-PERFORMANCE-EVIDENCE-001 / -AC-001) through the
 * repository evidence runner: a device envelope without measured low-end
 * results under a Slow-4G-or-worse network fails CI; a complete one passes.
 * Fixtures are in-memory test data, not repository evidence or measurements.
 */
import { checkEvidenceFiles, type EvidenceFile } from './evidence-records.cli';

const DIMENSIONS = [
  'STARTUP',
  'INTERACTION',
  'MEMORY',
  'STORAGE',
  'BATTERY',
  'SYNC',
];
const REF = `docs/product/country-evidence/runs/fixture.json@sha256:${'a'.repeat(64)}`;
const SLOW_4G = {
  label: 'Slow 4G',
  rtt_ms: 150,
  downlink_kbps: 1600,
  uplink_kbps: 600,
};

const completeEnvelope = () => ({
  device: {
    model: 'Fixture-Phone',
    ram_gb: 2,
    obtainable_in_country: true,
    country_code: 'GH',
  },
  network_profile: SLOW_4G,
  thresholds: DIMENSIONS.map((dimension) => ({
    dimension,
    limit: 1,
    unit: 'u',
  })),
  measurements: DIMENSIONS.map((dimension) => ({
    dimension,
    value: 0.5,
    unit: 'u',
    device_model: 'Fixture-Phone',
    network: SLOW_4G,
    evidence_ref: REF,
  })),
  image_bound_kb: 200,
  background_denied_run: {
    device_model: 'Fixture-Phone',
    background_work_denied: true,
    foreground_recovery_passed: true,
    evidence_ref: REF,
  },
});

const file = (
  record: unknown,
  extra: Record<string, unknown> = {},
): EvidenceFile => ({
  relPath: 'docs/product/country-evidence/device/fixture-device.json',
  bytes: Buffer.from(
    JSON.stringify({
      schema: 'bp.country-evidence.v1',
      kind: 'DEVICE_ENVELOPE',
      id: 'fixture-device',
      evidential: true,
      status: 'EVIDENCED',
      record,
      ...extra,
    }),
  ),
});

const rules = (record: unknown, extra?: Record<string, unknown>) =>
  checkEvidenceFiles([file(record, extra)]).failures.map((f) => f.rule);

describe('FR-002 device envelopes through the evidence runner', () => {
  it('accepts a complete envelope measured on the selected device', () => {
    expect(rules(completeEnvelope())).toEqual([]);
  });

  it('fails an evidential envelope without measured low-end results', () => {
    expect(rules({ ...completeEnvelope(), measurements: [] })).toContain(
      'DEVICE_ENVELOPE.MEASUREMENT_MISSING',
    );
  });

  it('fails a device above 3 GB RAM and a network better than Slow 4G', () => {
    const envelope = completeEnvelope();
    const failing = rules({
      ...envelope,
      device: { ...envelope.device, ram_gb: 4 },
      measurements: envelope.measurements.map((m) => ({
        ...m,
        network: { ...SLOW_4G, rtt_ms: 40 },
      })),
    });
    expect(failing).toEqual(
      expect.arrayContaining([
        'DEVICE_ENVELOPE.DEVICE_RAM_ABOVE_3_GB',
        'DEVICE_ENVELOPE.MEASUREMENT_NETWORK_BETTER_THAN_SLOW_4G',
        'DEVICE_ENVELOPE.MEASUREMENT_MISSING',
      ]),
    );
  });

  it('fails unbounded images and a failed background-denied recovery run', () => {
    const envelope = completeEnvelope();
    expect(
      rules({
        ...envelope,
        image_bound_kb: null,
        background_denied_run: {
          ...envelope.background_denied_run,
          foreground_recovery_passed: false,
        },
      }),
    ).toEqual(
      expect.arrayContaining([
        'DEVICE_ENVELOPE.IMAGES_UNBOUNDED',
        'DEVICE_ENVELOPE.FOREGROUND_RECOVERY_FAILED',
      ]),
    );
  });

  it('treats a measurement-free non-evidential template as INFO only', () => {
    const result = checkEvidenceFiles([
      file(
        { ...completeEnvelope(), measurements: [] },
        {
          evidential: false,
          status: 'PROPOSAL',
          non_evidential_notice: 'not evidence',
        },
      ),
    ]);
    expect(result.failures).toEqual([]);
    expect(result.infos.map((i) => i.rule)).toContain(
      'DEVICE_ENVELOPE.MEASUREMENT_MISSING',
    );
  });
});
