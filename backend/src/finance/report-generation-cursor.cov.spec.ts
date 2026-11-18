import { BadRequestException } from '@nestjs/common';
import { decodeReportGenerationCursor } from './report-generation-cursor.helper';

const enc = (o: unknown) =>
  Buffer.from(JSON.stringify(o)).toString('base64url');
const GEN = 'a'.repeat(32);
const valid = {
  version: 1,
  kind: 'report-generation',
  id: 'row-1',
  position: 'at',
  generation: GEN,
};

describe('decodeReportGenerationCursor', () => {
  it('returns null for an absent cursor', () => {
    expect(decodeReportGenerationCursor(undefined)).toBeNull();
    expect(decodeReportGenerationCursor('')).toBeNull();
  });
  it('decodes a valid cursor', () => {
    expect(decodeReportGenerationCursor(enc(valid))).toEqual({
      id: 'row-1',
      generation: GEN,
    });
  });
  it('rejects oversized, malformed or mismatched cursors', () => {
    expect(() => decodeReportGenerationCursor('x'.repeat(4097))).toThrow(
      BadRequestException,
    );
    expect(() => decodeReportGenerationCursor('%%%')).toThrow(
      BadRequestException,
    );
    for (const bad of [
      { ...valid, version: 2 },
      { ...valid, kind: 'other' },
      { ...valid, position: 'after' },
      { ...valid, id: '' },
      { ...valid, id: 5 },
      { ...valid, generation: 'xyz' },
      { ...valid, generation: 7 },
    ]) {
      expect(() => decodeReportGenerationCursor(enc(bad))).toThrow(
        'Invalid report pagination cursor',
      );
    }
  });
});
