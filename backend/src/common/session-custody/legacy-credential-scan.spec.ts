import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  exposedRetiredFields,
  prismaModelFields,
  scanSourcesForRetiredFields,
} from './legacy-credential-scan.helper';

const BACKEND = join(__dirname, '..', '..', '..');
const SRC = join(BACKEND, 'src');

function listTs(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) listTs(p, out);
    else if (p.endsWith('.ts')) out.push(p);
  }
  return out;
}

describe('BPA-SESSION-CUSTODY FR-009 no reader or writer for the retired fields', () => {
  it('FR-009: no non-test backend source names password_hash or two_factor_secret', () => {
    const files = listTs(SRC).map((p) => ({
      path: `backend/${relative(BACKEND, p).replace(/\\/g, '/')}`,
      content: readFileSync(p, 'utf8'),
    }));
    expect(files.length).toBeGreaterThan(100);
    expect(scanSourcesForRetiredFields(files)).toEqual([]);
  });

  it('FR-009: the Prisma model public_users no longer projects the retired fields', () => {
    const schema = readFileSync(join(BACKEND, 'prisma', 'schema.prisma'), 'utf8');
    const fields = prismaModelFields(schema, 'public_users');
    expect(fields).toContain('email');
    expect(fields).not.toContain('password_hash');
    expect(fields).not.toContain('two_factor_secret');
  });

  it('FR-009: the backend OpenAPI contract does not expose the retired fields', () => {
    const openapi = join(BACKEND, 'openapi.json');
    expect(existsSync(openapi)).toBe(true);
    expect(exposedRetiredFields(readFileSync(openapi, 'utf8'))).toEqual([]);
  });

  it('FR-009: the generated TypeScript and Dart client packages do not expose the retired fields', () => {
    const packages = join(BACKEND, '..', 'packages');
    const files: string[] = [];
    const walk = (dir: string) => {
      if (!existsSync(dir)) return;
      for (const name of readdirSync(dir)) {
        if (name === 'node_modules' || name.startsWith('.')) continue;
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|dart|json)$/.test(p)) files.push(p);
      }
    };
    walk(packages);
    const exposed = files.filter((p) => exposedRetiredFields(readFileSync(p, 'utf8')).length > 0);
    expect(exposed).toEqual([]);
  });

  it('FR-009: the scan itself fails on a non-test reader and ignores tests', () => {
    const hits = scanSourcesForRetiredFields([
      { path: 'backend/src/x/x.service.ts', content: 'a\nselect: { passwordHash: true }' },
      { path: 'backend/src/x/x.service.spec.ts', content: 'password_hash' },
    ]);
    expect(hits).toEqual([{ path: 'backend/src/x/x.service.ts', line: 2, field: 'passwordHash' }]);
  });

  it('FR-009: a generated type that re-exposes a field is detected', () => {
    expect(exposedRetiredFields('type U = { two_factor_secret: string | null; password_hash: string }')).toEqual([
      'password_hash',
      'two_factor_secret',
    ]);
    expect(prismaModelFields('model a {\n  id String\n}', 'missing')).toEqual([]);
  });
});
