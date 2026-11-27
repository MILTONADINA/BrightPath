import * as fs from 'fs';
import * as path from 'path';
import { listSourceFiles } from './route-inventory.helper';
import {
  PRISMA_RAW_CALL,
  RAW_SQL_ALLOWLIST,
  UNSAFE_RAW_API,
} from './raw-sql-allowlist';

const SRC = path.resolve(__dirname, '..', '..');
const files = listSourceFiles(SRC, /\.ts$/).filter(
  (f) =>
    !/\.(spec|test)\.ts$/.test(f) &&
    !f.includes(`${path.sep}testing${path.sep}`),
);
const text = (f: string) => fs.readFileSync(f, 'utf8');
const rel = (f: string) => path.relative(SRC, f).split(path.sep).join('/');

describe('FR-003 parameterised queries and the Prisma.raw closed allowlist', () => {
  it('has no $queryRawUnsafe / $executeRawUnsafe outside tests', () => {
    const offenders = files
      .filter(
        (f) =>
          f !== path.join(__dirname, 'raw-sql-allowlist.ts') &&
          UNSAFE_RAW_API.test(text(f)),
      )
      .map(rel);
    expect(offenders).toEqual([]);
  });

  it('lists every Prisma.raw call site on the reviewed allowlist', () => {
    const allowed = new Set(RAW_SQL_ALLOWLIST.map((e) => e.file));
    const callers = files
      .filter(
        (f) =>
          f !== path.join(__dirname, 'raw-sql-allowlist.ts') &&
          PRISMA_RAW_CALL.test(text(f)),
      )
      .map(rel);
    expect(callers.filter((f) => !allowed.has(f))).toEqual([]);
    // No stale entries: every listed file still exists and still calls it.
    expect(
      RAW_SQL_ALLOWLIST.map((e) => e.file).filter((f) => !callers.includes(f)),
    ).toEqual([]);
  });

  it('records a non-empty review reason for every entry', () => {
    expect(Array.from(RAW_SQL_ALLOWLIST).length).toBeGreaterThan(0);
    for (const e of RAW_SQL_ALLOWLIST)
      expect(e.reason.trim().length).toBeGreaterThan(10);
  });

  it('the patterns detect the forbidden forms (mutation proof)', () => {
    expect(UNSAFE_RAW_API.test('prisma.$queryRawUnsafe(`x`)')).toBe(true);
    expect(UNSAFE_RAW_API.test('tx.$executeRawUnsafe<number>(q)')).toBe(true);
    expect(UNSAFE_RAW_API.test('prisma.$queryRaw`x`')).toBe(false);
    expect(PRISMA_RAW_CALL.test('Prisma.raw (x)')).toBe(true);
  });
});
