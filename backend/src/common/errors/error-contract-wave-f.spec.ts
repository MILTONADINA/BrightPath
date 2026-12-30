// INV-VERIFY-024-CLASS: Enumerates every production source of the wave f LMS folders and asserts each refusal code they send has a wire-contract row.
/**
 * BP-ERROR-CONTRACT-001: every code wave f sends has one row, with the status
 * it is sent with and without renaming it on the wire. The codes are read from
 * the sources that throw them, so a new one cannot be forgotten.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { registryProblems } from '../graph-native-offline-journeys-policy-helper';
import {
  refusal,
  type GovernedCode,
} from '../../release-control/governed/governed.errors';
import { ERROR_REGISTRY, registryEntryFor } from './error-contract.registry';
import {
  WAVE_F_ERROR_ROWS,
  WAVE_F_LEGACY_ALIASES,
} from './error-contract-wave-f-rows';

const SRC = join(__dirname, '../..');
const LMS_FOLDERS = [
  'lms/access-grants',
  'lms/evidence',
  'lms/governance',
  'lms/governed-records',
];
const LMS_FILES = [
  'lms/lms-unlocking-state.service.ts',
  'lms/lms-unlocking-override.service.ts',
];

const read = (file: string) => readFileSync(join(SRC, file), 'utf8');
const sources = (folder: string) =>
  readdirSync(join(SRC, folder))
    .filter((name) => name.endsWith('.ts') && !/spec|\.test\./.test(name))
    .map((name) => read(`${folder}/${name}`))
    .join('\n');

const platform = [
  ...read('release-control/governed/governed.errors.ts').matchAll(
    /^ {2}([A-Z_]+): \[/gm,
  ),
].map((match) => match[1]);

// The list is read from the refusal table itself.
const isGovernedCode = (code: string): code is GovernedCode =>
  platform.includes(code);

const lmsSource = [...LMS_FOLDERS.map(sources), ...LMS_FILES.map(read)].join(
  '\n',
);
const lms = [
  ...new Set(
    [
      ...lmsSource.matchAll(
        /(?:unavailable|evidenceRefused)\(\s*'([A-Z][A-Z_.]+)'/g,
      ),
      ...lmsSource.matchAll(/code: '([A-Z][A-Z_.]+)'/g),
      ...lmsSource.matchAll(
        /'(LMS_DISCUSSION_(?:HOLDS|RETENTION)_NOT_AVAILABLE)'/g,
      ),
    ].map((match) => match[1]),
  ),
];

// Rows another owner registers: the approver grant's own refusals.
const owned = lms.filter((code) => !code.startsWith('APPROVER_'));
const canonical = (wire: string) => WAVE_F_LEGACY_ALIASES[wire] ?? wire;
const rows = new Map(WAVE_F_ERROR_ROWS.map((row) => [row.code, row]));

describe('BP-ERROR-CONTRACT-001 wave f codes', () => {
  it('finds the codes of both branches that send new ones', () => {
    expect(platform).toHaveLength(24);
    expect(owned.length).toBeGreaterThanOrEqual(66);
  });

  it('rows are well formed and namespaced', () => {
    expect(registryProblems(WAVE_F_ERROR_ROWS)).toEqual([]);
  });

  it('a namespaced row keeps whole words of its wire code', () => {
    for (const [wire, code] of Object.entries(WAVE_F_LEGACY_ALIASES)) {
      const name = code.slice(code.indexOf('.') + 1);
      expect([wire, `_${wire}`.endsWith(`_${name}`)]).toEqual([wire, true]);
    }
  });

  it.each(platform)('%s has a row with the status it is sent with', (wire) => {
    // Already registered: the reused idempotency key.
    const row =
      rows.get(canonical(wire)) ?? registryEntryFor(wire) ?? undefined;
    if (!isGovernedCode(wire)) throw new Error(`${wire} is not a refusal`);
    expect(row?.status).toBe(refusal(wire).getStatus());
  });

  it.each(owned)('%s has a row', (wire) => {
    expect(rows.has(canonical(wire))).toBe(true);
  });

  // The shared registry also needs an ErrorCode member per row, which its
  // owner adds; until then this proves the rows join it without a collision.
  it('the rows can join the shared registry without a duplicate', () => {
    expect(registryProblems([...ERROR_REGISTRY, ...WAVE_F_ERROR_ROWS])).toEqual(
      [],
    );
    const taken = Object.keys(WAVE_F_LEGACY_ALIASES).filter(
      (wire) => registryEntryFor(wire) !== null,
    );
    expect(taken).toEqual([]);
  });

  it.each(Object.entries(WAVE_F_LEGACY_ALIASES))(
    'the wire code %s has its alias to a row',
    (_wire, code) => {
      expect(rows.has(code)).toBe(true);
    },
  );
});
