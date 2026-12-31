import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Read-only source inventory, not a runtime or release-admission gate.
const paths = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
  .split('\0').filter(Boolean);
const sourcePaths = paths.filter((path) =>
  /\.(?:ts|tsx|js|mjs|sql|dart)$/.test(path) &&
  /^(?:backend\/src\/|supabase\/(?:functions|migrations)\/|apps\/|packages\/|scripts\/)/.test(path) &&
  !/(?:\.spec[.-]|\.test\.|_test\.|\.integration\.|\/tests?\/|\/testing\/|\/e2e\/|seed|fixture|generated|\/integrations\/supabase\/|\.g\.dart$)/i.test(path));
const sources = sourcePaths.map((path) => ({ path, text: readFileSync(path, 'utf8') }));
const moduleText = sources.filter(({ path }) => path.startsWith('backend/src/disciplinary/'))
  .map(({ text }) => text).join('\n');
const schema = readFileSync('backend/prisma/schema.prisma', 'utf8');
const models = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)]
  .map((match) => ({ name: match[1], table: /@@map\("([^"]+)"\)/.exec(match[2])?.[1] ?? match[1] }));
const readOps = new Set(['findFirst', 'findFirstOrThrow', 'findUnique', 'findUniqueOrThrow', 'findMany', 'count', 'aggregate', 'groupBy']);
const writeOps = new Set(['create', 'createMany', 'createManyAndReturn', 'update', 'updateMany', 'updateManyAndReturn', 'upsert', 'delete', 'deleteMany']);
const inventory = [];
for (const model of models) {
  if (!moduleText.includes(model.name)) continue;
  const readers = [];
  const writers = [];
  const references = [];
  const pattern = new RegExp(`\\b${model.name}\\s*\\.\\s*(\\w+)`, 'g');
  for (const { path, text } of sources) {
    for (const match of text.matchAll(pattern)) {
      const ref = `${path}:${text.slice(0, match.index).split('\n').length}`;
      if (readOps.has(match[1]) && path.startsWith('backend/src/disciplinary/')) readers.push(ref);
      if (writeOps.has(match[1])) writers.push(ref);
    }
    // Preserve every named reference for manual review of SQL, aliases and bracket access.
    if ((model.name.startsWith('conduct_') || readers.length) &&
        (text.includes(model.name) || text.includes(model.table))) {
      references.push(path);
    }
    const sqlWrite = new RegExp(`\\b(?:INSERT\\s+INTO|UPDATE|DELETE\\s+FROM|MERGE\\s+INTO)\\s+(?:public\\.)?"?${model.table}"?\\b`, 'ig');
    for (const match of text.matchAll(sqlWrite)) {
      writers.push(`${path}:${text.slice(0, match.index).split('\n').length} (SQL)`);
    }
  }
  if (readers.length) inventory.push({ ...model, readers, writers, references });
}
const owned = inventory.filter((row) => /^(conduct_|behavior_incidents$|disciplinary_)/.test(row.name));
const gaps = owned.filter((row) => row.writers.length === 0);
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ owned, otherDependencies: inventory.filter((row) => !owned.includes(row)) }, null, 2));
} else {
  for (const row of owned) console.log(`CONDUCT TABLE: ${row.table}; first_writer=${row.writers[0] ?? 'NONE'}`);
}
console.log(`CONDUCT INVENTORY: ${owned.length} owned read tables; ${gaps.length} without detected non-test/non-seed writers`);
for (const gap of gaps) console.log(`CONDUCT GAP: ${gap.table}; readers=${gap.readers.join(',')}; writers=0`);
