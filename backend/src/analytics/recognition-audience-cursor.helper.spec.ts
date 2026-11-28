import { BadRequestException } from '@nestjs/common';
import {
  decodeAudienceCursor,
  encodeAudienceCursor,
} from './recognition-audience-cursor.helper';

const SCOPE = { tenantId: 'tenant-1', organizationId: 'school-1' };
const cursorOf = (json: string) => Buffer.from(json).toString('base64url');

describe('FR-011 recognition audience cursor decode', () => {
  it('returns the award id of a cursor minted for the same scope', () => {
    const cursor = encodeAudienceCursor(SCOPE as never, 'student-1', 'a1');
    expect(decodeAudienceCursor(cursor, SCOPE as never, 'student-1')).toBe(
      'a1',
    );
  });

  it.each(['null', '5', '"a1"', '[]', '{}', 'not json'])(
    'refuses a %s payload with the coded 400, never a 500',
    (json) => {
      expect(() =>
        decodeAudienceCursor(cursorOf(json), SCOPE as never, 'student-1'),
      ).toThrow(BadRequestException);
    },
  );
});
