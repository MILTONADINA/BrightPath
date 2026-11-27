// Moved from backend/src/grades/FR-006.grade-max-exact.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
// Enforces INV-TRUTH-026 (cited by the original spec) under INV-VERIFY-010 gate [83].
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/grades");
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
it('FR-006: the expand migration adds, backfills unambiguously, checks > 0 and dual-writes', () => {
    const dir = resolve(__dirname, '..', '..', '..', 'supabase', 'migrations');
    const migrations = readdirSync(dir);
    // INV-VERIFY-002: an empty or renamed migrations tree must fail here, not
    // resolve to "no expand migration" and fail only on the read below.
    if (migrations.length === 0) throw new Error(`scanned only 0 migrations in ${dir}`);
    const file = migrations.find((f) => f.endsWith('_02_grades_max_marks_exact.sql'));
    expect(file).toBeDefined();
    const sql = readFileSync(join(dir, file), 'utf8');
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS max_marks_exact numeric\(12,4\)/);
    expect(sql).toMatch(/WHERE max_marks_exact IS NULL\s+AND max_marks > 0/);
    expect(sql).toMatch(/CHECK \(max_marks_exact > 0\)/);
    expect(sql).toMatch(/BEFORE INSERT OR UPDATE ON public\.grades/);
    expect(sql).not.toMatch(/DROP COLUMN/);
});
