import { fakePrisma } from '../audiences/comm-lifecycle-fake.spec-helper';
import {
  checkQuietHours,
  QUIET_HOURS_POLICY_NOT_SIGNED,
} from './comm-quiet-hours.helper';

/**
 * features/feature-09 "Audience and quiet-hours policy lifecycles": the worker
 * reads only the signed version in force and otherwise suppresses.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-12-22T10:00:00Z');

type Row = Record<string, unknown>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === 'OR') return (want as Row[]).some((w) => matches(row, w));
    if (want && typeof want === 'object' && !(want instanceof Date)) {
      const op = want as Row;
      if ('gt' in op) return (row[key] as Date) > (op.gt as Date);
      if ('lte' in op) return (row[key] as Date) <= (op.lte as Date);
    }
    return row[key] === want;
  });
}

/** Honours `where` and `orderBy version desc`, as the database does. */
function signedStore(rows: Row[]) {
  return {
    comm_quiet_hours_policies: {
      findFirst: jest.fn(async ({ where }: { where: Row }) => {
        return (
          rows
            .filter((row) => matches(row, where))
            .sort((a, b) => Number(b.version) - Number(a.version))[0] ?? null
        );
      }),
    },
  };
}

function signed(version: number, over: Row = {}): Row {
  return {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    channel: 'sms',
    version,
    window_kind: 'none',
    start_minute: null,
    end_minute: null,
    timezone: 'Africa/Nairobi',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
    ...over,
  };
}

const check = async (rows: Row[]) =>
  checkQuietHours(
    await fakePrisma(signedStore(rows)),
    { tenant_id: TENANT, organization_id: SCHOOL },
    'sms',
    NOW,
  );

const NOT_SIGNED = { kind: 'suppress', reason: QUIET_HOURS_POLICY_NOT_SIGNED };

describe('AC3 the worker reads only the signed quiet-hours version in force', () => {
  it('suppresses as before when no version was ever signed', async () => {
    await expect(check([])).resolves.toEqual(NOT_SIGNED);
  });

  it('keeps the version in force while a newer one is not yet effective', async () => {
    const future = signed(2, {
      window_kind: 'daily',
      start_minute: 0,
      end_minute: 1439,
      effective_from: new Date('2027-01-01T00:00:00Z'),
    });
    await expect(check([signed(1), future])).resolves.toEqual({
      kind: 'dispatch',
    });
  });

  it('does not bring a superseded version back when its successor has ended', async () => {
    const ended = signed(2, {
      effective_to: new Date('2026-12-01T00:00:00Z'),
    });
    await expect(check([signed(1), ended])).resolves.toEqual(NOT_SIGNED);
  });

  it('serves a version whose end is still ahead', async () => {
    const open = signed(1, { effective_to: new Date('2027-01-01T00:00:00Z') });
    await expect(check([open])).resolves.toEqual({ kind: 'dispatch' });
  });

  it.each([
    ['tenant', { tenant_id: '11111111-1111-4111-8111-222222222222' }],
    ['school', { organization_id: '22222222-2222-4222-8222-333333333333' }],
    ['channel', { channel: 'email' }],
  ])('never reads another %s policy', async (_label, scope) => {
    await expect(check([signed(1, scope)])).resolves.toEqual(NOT_SIGNED);
  });
});
