import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { mapPrismaError } from './prisma-error.mapper';

const known = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('boom', {
    code,
    clientVersion: 'test',
  });

describe('mapPrismaError', () => {
  it('maps P2002 (unique) to 409 CONFLICT with a clean message', () => {
    const m = mapPrismaError(known('P2002'));
    expect(m).toEqual({
      status: HttpStatus.CONFLICT,
      code: 'CONFLICT',
      message: 'A record with these details already exists.',
    });
  });

  it('maps P2003 (foreign key) to 409 CONFLICT', () => {
    expect(mapPrismaError(known('P2003'))?.status).toBe(HttpStatus.CONFLICT);
  });

  it('maps P2025 (record not found) to 404 NOT_FOUND', () => {
    expect(mapPrismaError(known('P2025'))?.status).toBe(HttpStatus.NOT_FOUND);
  });

  it('maps P2000 (value too long) to 400 BAD_REQUEST', () => {
    expect(mapPrismaError(known('P2000'))?.status).toBe(HttpStatus.BAD_REQUEST);
  });

  it('maps P2020 (numeric value out of range) to a clean 400', () => {
    expect(mapPrismaError(known('P2020'))).toEqual({
      status: HttpStatus.BAD_REQUEST,
      code: 'BAD_REQUEST',
      message: 'A provided value is out of range.',
    });
  });

  it.each(['P2023', 'P2005', 'P2006', 'P2007', 'P2019'])(
    'maps %s (invalid input) to 400 BAD_REQUEST',
    (code) => {
      const m = mapPrismaError(known(code));
      expect(m?.status).toBe(HttpStatus.BAD_REQUEST);
      expect(m?.message).toBe('The request contains an invalid value.');
    },
  );

  it('maps a PrismaClientValidationError (bad Date / wrong type) to 400', () => {
    const err = new Prisma.PrismaClientValidationError('bad arg', {
      clientVersion: 'test',
    });
    expect(mapPrismaError(err)?.status).toBe(HttpStatus.BAD_REQUEST);
  });

  it('returns null for a genuine server-fault Prisma code (leaves it at 500)', () => {
    expect(mapPrismaError(known('P2024'))).toBeNull(); // pool timeout
    expect(mapPrismaError(known('P1001'))).toBeNull(); // cannot reach db
  });

  it('returns null for a non-Prisma error', () => {
    expect(mapPrismaError(new Error('plain'))).toBeNull();
    expect(mapPrismaError('a string')).toBeNull();
    expect(mapPrismaError(null)).toBeNull();
  });

  it('never leaks the raw Prisma message', () => {
    const leaky = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on the fields: (`tenant_id`,`code`)',
      { code: 'P2002', clientVersion: 'test' },
    );
    expect(mapPrismaError(leaky)?.message).not.toContain('tenant_id');
  });

  it('maps the derived-row write guard to its declared refusal', () => {
    const raised = new Error(
      'Database error. Code: `23514`. Message: `academic.derived_row_guard`',
    );
    expect(mapPrismaError(raised)).toMatchObject({
      status: HttpStatus.CONFLICT,
      code: 'ACADEMIC.ROW_DERIVED',
    });
  });
});
