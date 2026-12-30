// INV-VERIFY-024-CLASS: Enumerates every declared authority-field exception against the production source corpus and asserts each names real code.
import { readdirSync, readFileSync, statSync } from 'fs';
import { basename, join } from 'path';
import { AUTHORITY_FIELD_DECLARATION_EXCEPTIONS } from './authority-field-denylist';

/**
 * AUTHFIELD-TRUTH-001 (feature 53 FR-004): a declaration admits a caller-
 * supplied authority field only on the strength of the check it names, so the
 * check must name real code. Every `check` starts with `<file> <symbol>`: the
 * file must exist under src (a bare file name must exist somewhere under src)
 * and every dotted segment of the symbol must appear in that file. A check that
 * names a missing file or function fails here instead of reading as a guarantee.
 */
const SRC = join(__dirname, '..', '..');

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules') continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (name.endsWith('.ts') && !name.endsWith('.spec.ts')) out.push(path);
  }
  return out;
}

const FILES = walk(SRC);

function resolveFile(token: string): string[] {
  if (token.includes('/')) {
    const path = join(SRC, token);
    return FILES.includes(path) ? [path] : [];
  }
  return FILES.filter((file) => basename(file) === token);
}

describe('AUTHFIELD-TRUTH-001 every authority-field declaration names real code', () => {
  const entries = Object.entries(AUTHORITY_FIELD_DECLARATION_EXCEPTIONS);

  it('AUTHFIELD-TRUTH-001: the declaration list is not empty', () => {
    expect(entries.length).toBeGreaterThan(0);
  });

  it.each(entries)(
    'AUTHFIELD-TRUTH-001: %s names an existing file and symbol',
    (key, declaration) => {
      const [fileToken, symbolToken = ''] = declaration.check
        .trim()
        .split(/\s+/);
      // The check is the code that verifies the value, never the DTO class
      // that declares it: naming the declaring class proves nothing about scope.
      const declaringClass = key.split('::')[1].split('.')[0];
      const namedSymbol = symbolToken.replace(/[^A-Za-z0-9_.]/g, '');
      expect({
        namedSymbol,
        isDeclaringDto: namedSymbol.split('.')[0] === declaringClass,
      }).toEqual({
        namedSymbol,
        isDeclaringDto: false,
      });
      const files = resolveFile(fileToken);
      expect({ fileToken, found: files.length > 0 }).toEqual({
        fileToken,
        found: true,
      });
      const symbol = symbolToken.replace(/[^A-Za-z0-9_.]/g, '');
      expect(symbol.length).toBeGreaterThan(2);
      const segments = symbol.split('.').filter(Boolean);
      const named = files.some((file) => {
        const text = readFileSync(file, 'utf8');
        return segments.every((segment) =>
          new RegExp(`\\b${segment}\\b`).test(text),
        );
      });
      expect({ fileToken, symbol, named }).toEqual({
        fileToken,
        symbol,
        named: true,
      });
    },
  );
});
