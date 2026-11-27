// INV-VERIFY-024-CLASS: Enumerates every alumni source file and asserts none asserts tax treatment or a receipt flag.
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, resolve } from 'path';

// Spec: features/feature-44-alumni-contribution-model.md FR-009 (BP-BLUEPRINT-0699-001)
// and SC-004: no tax-deductibility assertion or receipt flag may appear in alumni
// DTOs, controllers, services or the published OpenAPI document. This is a
// static grep gate over source code; comments are stripped first so that
// documentation that names a retired field does not trip it.

const FORBIDDEN = /\b(tax_deductible|tax_receipt_issued|receipt_issued)\b/;

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

function findForbidden(source: string): string[] {
  return stripComments(source)
    .split('\n')
    .filter((line) => FORBIDDEN.test(line));
}

function alumniSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      out.push(...alumniSourceFiles(full));
    } else if (name.endsWith('.ts') && !name.endsWith('.spec.ts')) {
      out.push(full);
    }
  }
  return out;
}

const ALUMNI_DIR = resolve(__dirname);
const OPENAPI_PATH = resolve(__dirname, '..', '..', 'openapi.json');

describe('graph-alumni-contribution-model tax grep gate (FR-009)', () => {
  it('FR-009 detects a tax flag in code and ignores the same name in a comment', () => {
    expect(findForbidden('  tax_deductible?: boolean;')).toHaveLength(1);
    expect(findForbidden('  receipt_issued: true,')).toHaveLength(1);
    expect(findForbidden('// tax_deductible is retired')).toHaveLength(0);
    expect(findForbidden('/* tax_receipt_issued */ const x = 1;')).toHaveLength(
      0,
    );
  });

  it('FR-009 no alumni source file in src/alumni asserts tax treatment or a receipt flag', () => {
    const files = alumniSourceFiles(ALUMNI_DIR);
    expect(files.length).toBeGreaterThan(0);
    const offenders = files
      .filter((file) => findForbidden(readFileSync(file, 'utf8')).length > 0)
      .map((file) => file.slice(ALUMNI_DIR.length + 1));
    expect(offenders).toEqual([]);
  });

  it('FR-009 the published OpenAPI document exposes no tax-deductibility or receipt flag', () => {
    const openapi = readFileSync(OPENAPI_PATH, 'utf8');
    expect(
      openapi.match(/tax_deductible|tax_receipt_issued|receipt_issued/g),
    ).toBeNull();
  });
});
