import { mkdtempSync } from '../../test/temp-root';
import { chmodSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isWritable } from './build-artifact-identity.helper';

/** RELEASE-AUTH-AC-012: a protected deployment file must not be writable by the process. */
describe('isWritable (protected deployment files)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ra-writable-'));
  const file = (name: string, mode: number) => {
    const p = join(dir, name);
    writeFileSync(p, '{}');
    chmodSync(p, mode);
    return p;
  };

  it('under uid 0 a file with any write bit is writable', () => {
    expect(isWritable(file('rw.json', 0o644), 0)).toBe(true);
    expect(isWritable(file('gw.json', 0o464), 0)).toBe(true);
  });

  it('under uid 0 a file with no write bit is read-only', () => {
    expect(isWritable(file('ro.json', 0o444), 0)).toBe(false);
  });

  it('under uid 0 a missing file is treated as writable (fail closed)', () => {
    expect(isWritable(join(dir, 'absent.json'), 0)).toBe(true);
  });

  it('for an unprivileged uid access(W_OK) decides', () => {
    if (process.getuid?.() === 0)
      return expect(isWritable(file('x.json', 0o644), 0)).toBe(true);
    expect(isWritable(file('own-rw.json', 0o644), 1000)).toBe(true);
    expect(isWritable(file('own-ro.json', 0o444), 1000)).toBe(false);
  });
});
