import { format } from 'winston';
import {
  deviceStatusScrubFormat,
  scrubCrashEventDeviceStatus,
  scrubLogInfoInPlace,
} from './device-status-scrub.format';
import { findDeviceStatusFields } from '../graph-security-operations-incidents-policy-helper';

const CANARY = 'DEVICE-STATUS-CANARY-81';

describe('FR-006 device-status fields never reach logs or crash payloads', () => {
  it('FR-006 a log line seeded with root, debug and device-status canaries emits none of them', () => {
    // Drive the exact production format chain synchronously; a stream
    // transport would make the assertion depend on pipe scheduling.
    const chain = format.combine(deviceStatusScrubFormat(), format.json());
    const info = chain.transform({
      level: 'info',
      message: 'request completed',
      status: 200,
      rooted: CANARY,
      isJailbroken: CANARY,
      device: { model: 'Pixel', emulator: CANARY, debugMode: CANARY },
      device_status: CANARY,
    }) as Record<string | symbol, unknown>;
    const line = String(info[Symbol.for('message')]);
    expect(line).not.toContain(CANARY);
    const parsed = JSON.parse(line);
    expect(parsed).toMatchObject({
      message: 'request completed',
      status: 200,
      level: 'info',
      device: { model: 'Pixel' },
    });
    expect(findDeviceStatusFields(parsed)).toEqual([]);
  });

  it('FR-006 the in-place scrub keeps winston bookkeeping symbols and Error values intact', () => {
    const level = Symbol.for('level');
    const err = new Error('boom');
    const info: Record<string | symbol, unknown> = {
      [level]: 'error',
      message: 'x',
      err,
      rooted: true,
    };
    const out = scrubLogInfoInPlace(info as Record<string, unknown>);
    expect(out).toBe(info);
    expect(info[level]).toBe('error');
    expect(info.err).toBe(err);
    expect('rooted' in info).toBe(false);
  });

  it('FR-006 a crash event loses os.rooted and simulator but keeps its truthful exception', () => {
    const event = {
      exception: { values: [{ type: 'Error', value: 'restore failed' }] },
      contexts: {
        os: { name: 'Android', version: '14', rooted: true },
        device: { model: 'Pixel', simulator: true },
      },
      extra: { device_status: CANARY },
    };
    const out = scrubCrashEventDeviceStatus(event);
    expect(JSON.stringify(out)).not.toContain(CANARY);
    expect(findDeviceStatusFields(out)).toEqual([]);
    expect(out.exception.values[0].value).toBe('restore failed');
    expect(out.contexts.os).toEqual({ name: 'Android', version: '14' });
  });

  it('FR-006 diagnostic keys that merely mention debug, such as debug_meta, survive the scrub', () => {
    const event = {
      debug_meta: { images: [{ code_file: 'app.so' }] },
      extra: { debugId: 'abc' },
      contexts: { os: { rooted: true } },
    };
    const out = scrubCrashEventDeviceStatus(event) as Record<string, unknown>;
    expect(out.debug_meta).toEqual({ images: [{ code_file: 'app.so' }] });
    expect(out.extra).toEqual({ debugId: 'abc' });
    expect(findDeviceStatusFields(out)).toEqual([]);
  });
});
