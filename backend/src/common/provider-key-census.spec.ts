/**
 * Feature 80 FR-023: the custody record is bound to the names the backend
 * consumes. A provider key added to a template or a source file without
 * custody metadata fails here. Names only: no value and no `.env` is read.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { NOT_A_SECRET, PROVIDER_KEY_CENSUS } from './provider-key-census';
import {
  censusEntryProblems,
  custodyGaps,
  custodyName,
  declaredNames,
  isSecretShaped,
  OWNER_DECISION_REQUIRED,
  readNames,
  type CustodySources,
  type ProviderKeyEntry,
} from './provider-key-census.helper';
import { SECRET_INVENTORY } from './secret-inventory';

const SRC = join(__dirname, '..');
const TEMPLATES = ['.env.example', '.env.production.example'] as const;
/** Mirrors the test-only exclusions of backend/tsconfig.build.json. */
const TEST_ONLY_FILE =
  /(spec\.ts|test\.ts|\.spec-helper\.ts|fixtures?\.ts|\.spec-harness\.ts|\.fake\.ts|\.d\.ts)$/;
/** The two inventories name every key; naming one is not reading it. */
const RECORD_FILES = [
  'common/secret-inventory.ts',
  'common/provider-key-census.ts',
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name !== 'testing') walk(full, out);
    } else if (name.endsWith('.ts') && !TEST_ONLY_FILE.test(name))
      out.push(full);
  }
  return out;
}

const moduleName = (file: string): string =>
  relative(SRC, file).split(sep).join('/');

const entry = (over: Partial<ProviderKeyEntry> = {}): ProviderKeyEntry => ({
  name: 'ACME_API_KEY',
  issuer: 'Acme',
  purpose: 'Calls Acme',
  environment: 'production',
  owner: 'Platform owner',
  consumers: ['backend'],
  read_by: ['acme/acme.client.ts'],
  store: 'VERCEL_ENV',
  custody_class: 'REGENERABLE',
  rotation_procedure: 'Every 90 days by overlap',
  revocation_procedure: 'Revoke at Acme',
  break_glass: 'Owner issues a new key',
  compromise_recovery: 'Revoke, rotate, redeploy',
  rotation_limit_days: 90,
  short_lived_tokens: 'NOT_APPLICABLE',
  custody_record: 'OPS-KEYS-001-CUSTODY',
  owner_decisions: [],
  ...over,
});

const sources = (
  files: Record<string, string>,
  templates: string[] = [],
): CustodySources => ({ source: new Map(Object.entries(files)), templates });

const READS_ACME = { 'acme/acme.client.ts': 'const k = env.ACME_API_KEY;' };

describe('FR-023 provider key census (feature 80)', () => {
  // The shipped text goes straight into the analyser that the seeded cases prove.
  const real: CustodySources = {
    source: new Map<string, string>(
      walk(SRC)
        .filter((file) => !RECORD_FILES.includes(moduleName(file)))
        .map((file) => [moduleName(file), readFileSync(file, 'utf8')]),
    ),
    templates: TEMPLATES.map((file) =>
      readFileSync(join(SRC, '..', file), 'utf8'),
    ),
  };
  const gaps = custodyGaps(
    real,
    SECRET_INVENTORY,
    PROVIDER_KEY_CENSUS,
    NOT_A_SECRET,
  );

  it('scans a real population of sources and declared names', () => {
    expect(real.source.size).toBeGreaterThan(1000);
    expect(declaredNames(real.templates).size).toBeGreaterThan(150);
    const shapedReads = new Set(
      [...real.source.values()].flatMap(readNames).filter(isSecretShaped),
    );
    expect(shapedReads.size).toBeGreaterThan(25);
  });

  it('accounts for every secret-shaped name a template declares or a source reads', () => {
    expect(gaps.unlisted).toEqual([]);
  });

  it('lists no name that nothing declares or reads', () => {
    expect(gaps.stale).toEqual([]);
  });

  it('names as readers only files that read the key, and at least one when a source reads it', () => {
    expect(gaps.wrongReaders).toEqual([]);
    expect(gaps.missingReaders).toEqual([]);
  });

  it('puts no name on two lists', () => {
    expect(gaps.duplicated).toEqual([]);
  });

  it('records every FR-008 field for every entry, and names each undecided custody question', () => {
    expect(PROVIDER_KEY_CENSUS.length).toBeGreaterThan(20);
    for (const e of PROVIDER_KEY_CENSUS)
      expect([e.name, censusEntryProblems(e)]).toEqual([e.name, []]);
  });

  it('gives every not-a-secret row a reason', () => {
    expect(Object.keys(NOT_A_SECRET).length).toBeGreaterThan(0);
    for (const [name, reason] of Object.entries(NOT_A_SECRET))
      expect([name, reason.trim().length > 10]).toEqual([name, true]);
  });

  it('holds names only, never a value', () => {
    const text = JSON.stringify([PROVIDER_KEY_CENSUS, NOT_A_SECRET]);
    expect(text.length).toBeGreaterThan(1000);
    expect(text).not.toMatch(
      /eyJ|sk_(live|test)_|postgres(ql)?:\/\/|-----BEGIN/,
    );
  });

  describe('each rule fires on a seeded case', () => {
    const gapsFor = (
      input: CustodySources,
      census: ProviderKeyEntry[] = [],
      notSecret: Record<string, string> = {},
    ) => custodyGaps(input, [], census, notSecret);

    it('accepts a key that is read and recorded', () => {
      expect(gapsFor(sources(READS_ACME), [entry()])).toEqual({
        unlisted: [],
        stale: [],
        wrongReaders: [],
        missingReaders: [],
        duplicated: [],
      });
    });

    it('reports a provider key added without metadata, read or only declared', () => {
      expect(gapsFor(sources(READS_ACME)).unlisted).toEqual(['ACME_API_KEY']);
      expect(
        gapsFor(sources({}, ['# NEWPAY_CLIENT_SECRET=CHANGE_ME\n'])).unlisted,
      ).toEqual(['NEWPAY_CLIENT_SECRET']);
    });

    it('reports a listed name that nothing declares or reads', () => {
      expect(gapsFor(sources({}), [entry({ read_by: [] })]).stale).toEqual([
        'ACME_API_KEY',
      ]);
      expect(gapsFor(sources({}), [], { OLD_KEY_ID: 'an id' }).stale).toEqual([
        'OLD_KEY_ID',
      ]);
    });

    it('reports a reader that does not read the key and a read key with no reader', () => {
      const other = { ...READS_ACME, 'other.ts': '// ACME_API_KEY only here' };
      expect(
        gapsFor(sources(other), [entry({ read_by: ['other.ts', 'gone.ts'] })])
          .wrongReaders,
      ).toEqual(['ACME_API_KEY: gone.ts', 'ACME_API_KEY: other.ts']);
      expect(
        gapsFor(sources(READS_ACME), [entry({ read_by: [] })]).missingReaders,
      ).toEqual(['ACME_API_KEY']);
    });

    it('accepts a templated key-version read through its recorded marker', () => {
      const templated = sources(
        { 'bff.ts': 'const n = `ACME_${kind}_KEY_${id}`;' },
        ['# ACME_HANDLE_KEY_V1=\n'],
      );
      const row = entry({
        name: 'ACME_HANDLE_KEY',
        read_by: ['bff.ts'],
        read_marker: 'ACME_${kind}_KEY_',
      });
      expect(gapsFor(templated, [row]).wrongReaders).toEqual([]);
      expect(gapsFor(templated, [row]).unlisted).toEqual([]);
    });

    it('reports a name on two lists', () => {
      expect(
        gapsFor(sources(READS_ACME), [entry()], { ACME_API_KEY: 'public' })
          .duplicated,
      ).toEqual(['ACME_API_KEY']);
      expect(
        custodyGaps(
          sources(READS_ACME),
          [{ name: 'ACME_API_KEY' }],
          [entry()],
          {},
        ).duplicated,
      ).toEqual(['ACME_API_KEY']);
    });

    it('refuses an entry that omits a field or hides an undecided question', () => {
      expect(censusEntryProblems(entry())).toEqual([]);
      expect(censusEntryProblems(entry({ issuer: ' ' }))).toEqual(['issuer']);
      expect(censusEntryProblems(entry({ store: 'A_FILE' }))).toEqual([
        'store',
      ]);
      expect(
        censusEntryProblems(
          entry({ rotation_procedure: OWNER_DECISION_REQUIRED }),
        ),
      ).toEqual(['owner_decisions', 'rotation_limit_days']);
      expect(
        censusEntryProblems(entry({ short_lived_tokens: 'NOT_ASSESSED' })),
      ).toEqual(['owner_decisions']);
      expect(censusEntryProblems(entry({ read_by: [] }))).toEqual([
        'owner_decisions',
      ]);
    });

    it('refuses a custody class that no owner record decides unless the row says it is open', () => {
      const unrecorded = { custody_record: undefined };
      expect(censusEntryProblems(entry(unrecorded))).toEqual(['custody_class']);
      expect(
        censusEntryProblems(
          entry({ ...unrecorded, owner_decisions: ['Custody class'] }),
        ),
      ).toEqual([]);
    });
  });

  describe('name rules', () => {
    it.each([
      'SMTP_PASS',
      'BFF_HANDLE_KEY_V1',
      'BFF_SESSION_KEYS',
      'ACME_DSN',
      'SUPABASE_SERVICE_ROLE_KEY',
      'DATABASE_URL',
      'MPESA_PASSKEY',
      'KEYSTORE_BASE64',
      'SLACK_WEBHOOK',
      'ALERTS_WEBHOOK_URL',
    ])('treats %s as secret-shaped', (name) => {
      expect(isSecretShaped(name)).toBe(true);
    });

    it.each([
      'PORT',
      'SMTP_USER',
      'PAYROLL_ENABLED',
      'SUPABASE_URL',
      'WEBHOOK_DRAIN_BATCH',
    ])('does not treat %s as secret-shaped', (name) => {
      expect(isSecretShaped(name)).toBe(false);
    });

    it('folds a key-version suffix into one name', () => {
      expect(custodyName('BFF_HANDLE_KEY_V12')).toBe('BFF_HANDLE_KEY');
      expect(custodyName('CRON_SECRET')).toBe('CRON_SECRET');
    });

    it('reads the access shapes the backend uses and ignores comments', () => {
      const code = [
        "const a = process.env.A_KEY; const b = env['B_KEY'];",
        "this.config.get<string>('C_KEY'); config.getOrThrow('D_KEY');",
        "validatedSecret('E_KEY'); export const F_ENV = 'F_KEY';",
        "export const G_KEY = 'G_KEY'; const { H_KEY } = process.env;",
        "const n = { fingerprintKey: 'I_KEY' };",
        '// process.env.COMMENT_KEY',
        ' * env.BLOCK_KEY',
      ].join('\n');
      expect([...new Set(readNames(code))].sort()).toEqual(
        ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'].map((l) => `${l}_KEY`),
      );
    });
  });
});
