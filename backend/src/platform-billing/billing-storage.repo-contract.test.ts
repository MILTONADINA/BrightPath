import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

describe('billing storage, term calendars and price reading on the replayed chain', () => {
  let seen: Record<string, unknown>;
  beforeAll(() => {
    const root = join(__dirname, '../../..');
    const result = spawnSync(
      process.execPath,
      [join(__dirname, 'billing-storage-runner.mjs')],
      {
        cwd: join(root, 'backend'),
        encoding: 'utf8',
        timeout: 180000,
        env: {
          ...process.env,
          TS_NODE_PROJECT: join(root, 'backend/tsconfig.json'),
        },
        input: JSON.stringify({
          migrations: join(root, 'supabase/migrations'),
          replayScript: join(root, 'scripts/lib/pglite-whole-chain-replay.mjs'),
        }),
      },
    );
    const line = result.stdout
      ?.split('\n')
      .find((l) => l.startsWith('STORAGE '));
    if (result.status !== 0 || !line)
      throw new Error(result.stderr || `storage exit ${result.status}`);
    seen = JSON.parse(line.slice('STORAGE '.length)) as Record<string, unknown>;
  }, 200000);

  it('keeps no billing fact in a JSON column', () => {
    expect(seen.jsonColumns).toEqual([]);
  });
  it('gives the backend role the calendar to read and nothing to publish', () => {
    expect(seen.serviceSelect).toBe('resolved');
    expect(seen.serviceInsert).toContain('permission denied');
  });
  it('reads the current calendar version first, then the date', () => {
    expect(seen.current).toEqual({
      endsAt: '2026-04-10T00:00:00.000Z',
      version: 'v2',
    });
    expect(seen.dropped).toBe('BILLING_TERM_CALENDAR_UNPUBLISHED');
    expect(seen.droppedInstant).toBe('BILLING_TERM_CALENDAR_UNPUBLISHED');
  });
  it('refuses overlapping terms within a country and version', () => {
    expect(seen.overlap).toContain('exclusion constraint');
  });
  it('records a provider payment once', () => {
    expect(seen.first).toBe('resolved');
  });
  it('refuses the same charge for the same tenant again', () => {
    expect(seen.sameTenant).toContain(
      'platform_billing_quote_charges_provider_ref',
    );
  });
  it('refuses the same charge for a second tenant, naming none', () => {
    expect(seen.otherTenant).toBe('BILLING_PROVIDER_REF_REUSED');
  });
  it('accepts the same reference at another merchant account', () => {
    expect(seen.otherMerchant).toBe('resolved');
  });
  it('P8-66: a new approved version applies from the next period start', () => {
    expect(seen.unapproved).toBe('BILLING_PRICE_UNAVAILABLE');
    expect(seen.before).toMatchObject({
      version: 'price-list-v11',
      rateMinor: '10000',
      region: 'KENYA',
      cadence: 'term',
      currency: 'KES',
    });
    expect(seen.after).toMatchObject({
      version: 'price-list-v13',
      rateMinor: '12000',
    });
    expect(seen.unpriced).toBe('BILLING_PRICE_UNAVAILABLE');
  });
});
