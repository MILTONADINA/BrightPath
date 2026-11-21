import * as fs from 'fs';
import * as path from 'path';

/**
 * Recursively list the files under `dir` that `accept` selects.
 *
 * Fail closed: a missing root throws. The previous implementation returned an
 * empty list, which turned a missing checkout into a vacuous pass
 * (INV-VERIFY-010). Both the in-mount identity scan and its repository-level
 * portal scan therefore measure a tree that must exist.
 */
export function walk(
  dir: string,
  accept: (file: string) => boolean,
  out: string[] = [],
): string[] {
  if (!fs.existsSync(dir)) {
    throw new Error(`scan root is absent: ${path.basename(dir)}`);
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walk(full, accept, out);
    } else if (accept(full)) {
      out.push(full);
    }
  }
  return out;
}
