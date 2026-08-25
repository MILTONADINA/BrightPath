import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function productionSources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return entry.name === 'tests' ? [] : productionSources(path);
    }
    return /\.(?:ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name)
      ? [path]
      : [];
  });
}

describe('canonical product identity', () => {
  it('keeps legacy product names and placeholder help destinations out of production copy', () => {
    const files = productionSources(join(process.cwd(), 'src'));
    const violations = files.flatMap((file) => {
      const source = readFileSync(file, 'utf8');
      return /schoolhub|https:\/\/example\.com\/video/i.test(source) ? [file] : [];
    });

    expect(violations).toEqual([]);
  });
});
