// Shared helpers for cross-repo contract proofs (INV-VERIFY-010).
// These assertions read files outside backend/, which the canonical backend
// receipt never mounts, so they run here at repository level, where a missing
// file is a hard failure (readFileSync throws) and never a silent pass.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const read = (...parts) => readFileSync(join(REPO, ...parts), 'utf8');
export const migration = (name) => read('supabase', 'migrations', name);
