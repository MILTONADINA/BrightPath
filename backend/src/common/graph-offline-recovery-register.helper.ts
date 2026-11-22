/**
 * BP-COUNTRY-PROFILE-EVIDENCE-001: the register row and the bound task ids of
 * feature-28 offline recovery, as bundled fixtures inside backend/.
 *
 * The canonical backend receipt mounts only backend/ (INV-VERIFY-010), so the
 * spec reads these fixtures and the live repository files are compared with
 * them by graph-offline-recovery-acceptance.repo-contract.test.ts at gate [84]
 * (INV-VERIFY-097), where an absent file throws instead of skipping.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const REQUIREMENT = 'BP-COUNTRY-PROFILE-EVIDENCE-001';
export const FIXTURE_REGISTER = join(
  __dirname,
  'fixtures/bp-country-profile-evidence-001.register.csv',
);
export const FIXTURE_TASKS = join(
  __dirname,
  'fixtures/bp-country-profile-evidence-001.tasks.json',
);

export function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      cells.push(cell);
      cell = '';
    } else cell += ch;
  }
  cells.push(cell);
  return cells;
}

export function rowFrom(text: string): Record<string, string> {
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
  const header = parseCsvLine(lines[0]);
  const rows = lines
    .slice(1)
    .map(parseCsvLine)
    .filter((cells) => cells[header.indexOf('requirement_id')] === REQUIREMENT);
  if (rows.length !== 1) {
    throw new Error(
      `expected exactly one ${REQUIREMENT} register row, found ${rows.length}`,
    );
  }
  return Object.fromEntries(header.map((h, i) => [h, rows[0][i]]));
}

export interface TaskCatalogue {
  tasks: { id: string; requirement_ids: number[] }[];
  tables: { requirements: string[] };
}

export function registerRow(): Record<string, string> {
  return rowFrom(readFileSync(FIXTURE_REGISTER, 'utf8'));
}

export function boundTaskIds(): string[] {
  return (
    JSON.parse(readFileSync(FIXTURE_TASKS, 'utf8')) as { bound_tasks: string[] }
  ).bound_tasks;
}
