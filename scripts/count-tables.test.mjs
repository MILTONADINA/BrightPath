// count-tables.js runs as an ES module (the root package is "type": "module"):
// it once called require() and died with a ReferenceError before reading anything.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { mkdtempSync } from './test-temp-root.mjs';

const SCRIPT = new URL('./count-tables.js', import.meta.url).pathname;

test('count-tables.js runs as an ES module and counts tables, functions and enums', () => {
  const root = mkdtempSync(join(tmpdir(), 'brightpath-count-tables-'));
  try {
    mkdirSync(join(root, 'src/integrations/supabase'), { recursive: true });
    writeFileSync(
      join(root, 'src/integrations/supabase/types.ts'),
      [
        'export type Database = {',
        '  public: {',
        '    Tables: {',
        '      students: {',
        '        Row: { id: string }',
        '      }',
        '    }',
        '    Enums: {',
        '      app_role: {',
        '    }',
        '    Functions: {',
        '      get_user_tenant_id: {',
        '    }',
        '  }',
        '}',
        '',
      ].join('\n'),
    );
    const run = spawnSync(process.execPath, [SCRIPT], { cwd: root, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /Tables: 1\b/);
    assert.match(run.stdout, /Functions: 1\b/);
    assert.match(run.stdout, /Enums: 1\b/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
