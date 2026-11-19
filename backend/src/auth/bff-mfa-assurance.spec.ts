import 'reflect-metadata';
import { loadSessionElevation } from './mfa-session-proof.helper';
import { ALLOW_WITHOUT_MFA_KEY } from './allow-without-mfa.decorator';
import { ElevationCeremonyController } from './web-ceremonies/elevation-ceremony.controller';

it('allows the authenticated BFF elevation ceremony before MFA', () => {
  expect(
    Reflect.getMetadata(
      ALLOW_WITHOUT_MFA_KEY,
      ElevationCeremonyController.prototype.elevate,
    ),
  ).toBe(true);
});

it('bounds assurance to fifteen minutes in the database reader', async () => {
  let query = '';
  const db = {
    $queryRaw: jest.fn(async (sql: { strings: string[] }) => {
      query = sql.strings.join('?');
      return [];
    }),
  };
  await loadSessionElevation(db, 'u', 's');
  expect(query).toContain(
    "e.elevated_at > clock_timestamp() - interval '15 minutes'",
  );
  expect(query).toContain('e.elevated_at <= clock_timestamp()');
});
