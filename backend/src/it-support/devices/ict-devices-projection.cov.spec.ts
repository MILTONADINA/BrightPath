import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  decodeSequenceCursor,
  encodeSequenceCursor,
  ictSemanticDigest,
  isUniqueViolationOn,
  toIctCustodyEventView,
  toIctDeviceView,
} from './ict-devices-projection.helper';

const at = new Date('2026-11-01T10:00:00Z');
const known = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError('x', {
    code,
    clientVersion: 'v',
    meta,
  });

describe('ICT device projections', () => {
  it('projects a device with nullable custodian and location and ISO instants', () => {
    const base = {
      id: 'd1',
      organization_id: 'o1',
      asset_tag: 'A',
      type: 'laptop',
      status: 'active',
      version: 2,
      created_at: at,
      updated_at: at,
    };
    expect(
      toIctDeviceView({
        ...base,
        current_custodian_id: null,
        location: null,
      } as never),
    ).toMatchObject({
      current_custodian_id: null,
      location: null,
      created_at: '2026-11-01T10:00:00.000Z',
    });
    expect(
      toIctDeviceView({
        ...base,
        current_custodian_id: 'c1',
        location: 'lab',
      } as never),
    ).toMatchObject({ current_custodian_id: 'c1', location: 'lab' });
    expect(
      toIctDeviceView({
        ...base,
        current_custodian_id: undefined,
        location: undefined,
      } as never),
    ).toMatchObject({ current_custodian_id: null, location: null });
  });

  it('projects a custody event normalising absent custodians and actor to null', () => {
    const row = {
      id: 'e1',
      device_id: 'd1',
      sequence_no: 3,
      effective_at: at,
      reason: 'swap',
    };
    expect(
      toIctCustodyEventView({
        ...row,
        from_custodian_id: undefined,
        to_custodian_id: undefined,
        actor_id: undefined,
      } as never),
    ).toEqual({
      ...row,
      effective_at: '2026-11-01T10:00:00.000Z',
      from_custodian_id: null,
      to_custodian_id: null,
      actor_id: null,
    });
    expect(
      toIctCustodyEventView({
        ...row,
        from_custodian_id: 'a',
        to_custodian_id: 'b',
        actor_id: 'u',
      } as never),
    ).toMatchObject({
      from_custodian_id: 'a',
      to_custodian_id: 'b',
      actor_id: 'u',
    });
  });
});

describe('semantic digest and cursors', () => {
  it('digests meaning, not key order, and binds operation and actor', () => {
    expect(
      ictSemanticDigest('op', 'u1', {
        a: 1,
        b: [{ y: 2, x: 1 }],
        c: undefined,
      }),
    ).toBe(ictSemanticDigest('op', 'u1', { b: [{ x: 1, y: 2 }], a: 1 }));
    expect(ictSemanticDigest('op', 'u1', { a: 1 })).not.toBe(
      ictSemanticDigest('op', 'u2', { a: 1 }),
    );
    expect(ictSemanticDigest('op', 'u1', { a: 1 })).not.toBe(
      ictSemanticDigest('op2', 'u1', { a: 1 }),
    );
  });

  it('round-trips a sequence cursor, starts at zero, and refuses everything malformed', () => {
    expect(decodeSequenceCursor(encodeSequenceCursor(7))).toBe(7);
    expect(decodeSequenceCursor(undefined)).toBe(0);
    const enc = (o: unknown) =>
      Buffer.from(JSON.stringify(o)).toString('base64url');
    for (const bad of [
      'x'.repeat(257),
      '!!not-json',
      enc({ v: 2, seq: 1 }),
      enc({ v: 1, seq: 0 }),
      enc({ v: 1, seq: 1.5 }),
      enc({ v: 1, seq: '3' }),
    ]) {
      expect(() => decodeSequenceCursor(bad)).toThrow(BadRequestException);
    }
  });

  it('recognises a unique violation only on the named column', () => {
    expect(isUniqueViolationOn(new Error('x'), 'asset_tag')).toBe(false);
    expect(isUniqueViolationOn(known('P2003'), 'asset_tag')).toBe(false);
    expect(
      isUniqueViolationOn(
        known('P2002', { target: ['tenant_id', 'asset_tag'] }),
        'asset_tag',
      ),
    ).toBe(true);
    expect(
      isUniqueViolationOn(
        known('P2002', { target: 'devices_asset_tag_key' }),
        'asset_tag',
      ),
    ).toBe(true);
    expect(
      isUniqueViolationOn(
        known('P2002', { target: ['intent_id'] }),
        'asset_tag',
      ),
    ).toBe(false);
    expect(isUniqueViolationOn(known('P2002'), 'asset_tag')).toBe(false);
  });
});
