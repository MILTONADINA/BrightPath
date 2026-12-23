/**
 * BP-BLUEPRINT-0033-AC-001, one clause: "instants MUST retain offsets".
 * `security_rounds.round_time` is a timestamptz. An instant sent without an
 * offset would be read in the server's own timezone and stored as a different
 * moment, so both boundaries that accept it refuse it.
 */
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SyncPushRecordDto } from './sync-push-record.dto';
import { SyncPushSecurityRoundDto } from './sync-push-security-round.dto';

const ID = '11111111-1111-4111-8111-111111111111';

const boundaries = [
  ['the aggregate sync body', SyncPushRecordDto],
  ['the security round body', SyncPushSecurityRoundDto],
] as const;

async function refusedProperties(
  dto: (typeof boundaries)[number][1],
  roundTime: string,
): Promise<string[]> {
  const errors = await validate(
    plainToInstance(dto, {
      id: ID,
      checkpoint: 'North gate',
      round_time: roundTime,
    }),
  );
  return errors.map((error) => error.property);
}

describe.each(boundaries)(
  'round_time on %s retains its offset',
  (_name, dto) => {
    it.each([
      '2026-08-15T14:30:00',
      '2026-08-15T14:30:00.000',
      '2026-08-15',
      '2026-08-15 14:30:00Z',
    ])('refuses %s', async (value) => {
      await expect(refusedProperties(dto, value)).resolves.toEqual([
        'round_time',
      ]);
    });

    // The mobile app sends `DateTime.toUtc().toIso8601String()` (Z, with up to
    // six fraction digits); the server's correction sends `toISOString()`.
    it.each([
      '2026-08-15T11:30:00Z',
      '2026-08-15T11:30:00.000Z',
      '2026-08-15T11:30:00.000123Z',
      '2026-08-15T14:30:00+03:00',
      '2026-08-15T06:30:00-05:00',
    ])('accepts %s', async (value) => {
      await expect(refusedProperties(dto, value)).resolves.toEqual([]);
    });
  },
);
