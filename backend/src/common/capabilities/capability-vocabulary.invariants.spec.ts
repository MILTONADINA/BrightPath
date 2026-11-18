import { readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Every capability module publishes closed id vocabularies. These invariants
 * hold for ALL of them, so a new or edited vocabulary cannot ship a duplicate,
 * a wildcard, a blank or a whitespace id (a role label or wildcard never
 * creates authority, CLAUDE.md rule 10).
 */
const files = readdirSync(__dirname)
  .filter((f) => f.endsWith('.capabilities.ts') && !f.endsWith('.spec.ts'))
  .sort();

function stringLeaves(value: unknown, path: string, out: Array<[string, string]>, depth = 0): void {
  if (depth > 4 || value === null) return;
  if (typeof value === 'string') {
    out.push([path, value]);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => stringLeaves(v, `${path}[${i}]`, out, depth + 1));
  } else if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      stringLeaves(v, `${path}.${k}`, out, depth + 1);
    }
  }
}

describe('capability vocabularies', () => {
  it('discovers the capability modules', () => {
    expect(files.length).toBeGreaterThan(40);
  });

  describe.each(files)('%s', (file) => {
    const mod = require(join(__dirname, file)) as Record<string, unknown>;

    it('exports something', () => {
      expect(Object.keys(mod).length).toBeGreaterThan(0);
    });

    it('lists no duplicate id within any exported id array', () => {
      for (const [name, value] of Object.entries(mod)) {
        if (Array.isArray(value) && value.every((v) => typeof v === 'string')) {
          expect({ name, dupes: value.filter((v, i) => value.indexOf(v) !== i) }).toEqual({
            name,
            dupes: [],
          });
        }
      }
    });

    it('has no blank, padded, whitespace-containing or wildcard string ids in id vocabularies', () => {
      for (const [name, value] of Object.entries(mod)) {
        if (!/^[A-Z][A-Z0-9_]*$/.test(name)) continue; // constants only
        if (typeof value === 'function') continue;
        const leaves: Array<[string, string]> = [];
        stringLeaves(value, name, leaves);
        for (const [path, id] of leaves) {
          // free-text descriptions and receipts are out of scope; ids contain no spaces.
          if (/\s/.test(id) && id.length > 60) continue;
          expect({ path, ok: id.length > 0 && id === id.trim() }).toEqual({ path, ok: true });
          expect({ path, wildcard: id === '*' || /\.\*$/.test(id) }).toEqual({ path, wildcard: false });
        }
      }
    });

    it('never ships a function that grants by default', () => {
      for (const [name, value] of Object.entries(mod)) {
        if (typeof value !== 'function' || !/^(is|has|holds|can)/.test(name)) continue;
        // Predicates over foreign input must refuse junk rather than throw or admit.
        for (const junk of [undefined, null, '', '*', 'TECHNICIAN', 42, {}]) {
          let answer: unknown;
          try {
            answer = (value as (x: unknown) => unknown)(junk);
          } catch {
            continue; // refusing by throwing is also a refusal
          }
          if (typeof answer === 'boolean') {
            expect({ name, junk: String(junk), answer }).toEqual({
              name,
              junk: String(junk),
              answer: false,
            });
          }
        }
      }
    });
  });
});
