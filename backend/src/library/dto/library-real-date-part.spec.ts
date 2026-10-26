import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BorrowBookDto, CreateBookDto, UpdateBookDto } from './library.dto';
import {
  ChangeLibraryLicenceDto,
  RegisterLibraryLicenceDto,
} from './library-copy.dto';
import { CreateReservationDto } from './library-circulation.dto';
import { GrantResourcePermissionDto } from './library-resources.dto';

/**
 * Bare @IsDateString() accepts `2026-02-30` (ISO 8601 shape only) and the value
 * later rolls over to 2 March. Every library date / date-time field must name a
 * real calendar day.
 */
type Ctor = new () => object;

const fields: Array<[string, Ctor, string]> = [
  ['CreateBookDto.purchase_date', CreateBookDto, 'purchase_date'],
  ['UpdateBookDto.purchase_date', UpdateBookDto, 'purchase_date'],
  ['BorrowBookDto.dueDate', BorrowBookDto, 'dueDate'],
  [
    'GrantResourcePermissionDto.expires_at',
    GrantResourcePermissionDto,
    'expires_at',
  ],
  ['CreateReservationDto.expires_at', CreateReservationDto, 'expires_at'],
  [
    'RegisterLibraryLicenceDto.expires_at',
    RegisterLibraryLicenceDto,
    'expires_at',
  ],
  ['ChangeLibraryLicenceDto.expires_at', ChangeLibraryLicenceDto, 'expires_at'],
];

async function failsOn(ctor: Ctor, prop: string, value: string) {
  const errors = await validate(plainToInstance(ctor, { [prop]: value }));
  return errors.some((e) => e.property === prop);
}

describe.each(fields)('%s is a real calendar day', (_name, ctor, prop) => {
  it.each(['2026-04-15', '2028-02-29', '2026-04-15T10:00:00Z'])(
    'accepts %s',
    async (value) => {
      expect(await failsOn(ctor, prop, value)).toBe(false);
    },
  );

  it.each(['2026-02-30', '2027-02-29', '2026-13-45', '2026-02-30T10:00:00Z'])(
    'rejects %s',
    async (value) => {
      expect(await failsOn(ctor, prop, value)).toBe(true);
    },
  );

  it('rejects an unbounded fractional second but accepts a nanosecond date-time', async () => {
    const huge = `2026-04-15T10:00:00.${'1'.repeat(100000)}Z`;
    expect(await failsOn(ctor, prop, huge)).toBe(true);
    expect(
      await failsOn(ctor, prop, '2026-04-15T10:00:00.123456789+05:30'),
    ).toBe(false);
  });
});
