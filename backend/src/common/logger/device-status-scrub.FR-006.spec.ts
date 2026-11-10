import { createLogger, format, transports } from 'winston';
import { Writable } from 'node:stream';
import {
  deviceStatusScrubFormat,
  scrubCrashEventDeviceStatus,
  scrubLogInfoInPlace,
} from './device-status-scrub.format';
import { findDeviceStatusFields } from '../graph-security-operations-incidents-policy-helper';

const CANARY = 'DEVICE-STATUS-CANARY-81';

describe('FR-006 device-status fields never reach logs or crash payloads', () => {
  it('FR-006 a log line seeded with root, debug and device-status canaries emits none of them', () => {
    const lines: string[] = [];
    const sink = new Writable({
      write(chunk, _enc, done) {
        lines.push(String(chunk));
        done();
      },
    });
    const logger = createLogger({
      format: format.combine(deviceStatusScrubFormat(), format.json()),
      transports: [new transports.Stream({ stream: sink })],
    });
    logger.info('request completed', {
      status: 200,
      rooted: CANARY,
      isJailbroken: CANARY,
      device: { model: 'Pixel', emulator: CANARY, debugMode: CANARY },
      device_status: CANARY,
    });
    expect(lines).toHaveLength(1);
    expect(lines[0]).not.toContain(CANARY);
    const parsed = JSON.parse(lines[0]);
    expect(parsed).toMatchObject({ message: 'request completed', status: 200, level: 'info', device: { model: 'Pixel' } });
    expect(findDeviceStatusFields(parsed)).toEqual([]);
  });

  it('FR-006 the in-place scrub keeps winston bookkeeping symbols and Error values intact', () => {
    const level = Symbol.for('level');
    const err = new Error('boom');
    const info: Record<string | symbol, unknown> = { [level]: 'error', message: 'x', err, rooted: true };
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
});
