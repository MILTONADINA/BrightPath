// Moved from backend/src/common/fr-016-fr-017-pin-policy.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
// Enforces INV-SEC-021 (cited by the original spec) under INV-VERIFY-010 gate [83].
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/common");
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const REPO = join(__dirname, '..', '..', '..');
const FLUTTER_LIB = join(REPO, 'apps', 'flutter', 'lib');
const TRANSPORT_TRUST = join(FLUTTER_LIB, 'core', 'security', 'transport_trust.dart');
function dartFiles(dir, out = []) {
    const entries = readdirSync(dir);
    // INV-VERIFY-002: a missing or renamed source tree must fail here, not
    // return an empty corpus the scan below certifies as having no offenders.
    if (entries.length === 0) throw new Error(`scanned only 0 entries in ${dir}`);
    for (const name of entries) {
        const full = join(dir, name);
        if (statSync(full).isDirectory())
            dartFiles(full, out);
        else if (name.endsWith('.dart'))
            out.push(full);
    }
    return out;
}
it('FR-016: Flutter PinPolicy has only the disabled value and it is active', () => {
    const source = readFileSync(TRANSPORT_TRUST, 'utf8');
    const decl = source.match(/enum\s+PinPolicy\s*\{([^}]*)\}/);
    expect(decl).not.toBeNull();
    const values = decl[1]
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
    expect(values).toEqual(['disabled']);
    expect(source).toMatch(/PinPolicy\s+activePinPolicy\s*=\s*PinPolicy\.disabled\s*;/);
});
it('FR-017: apps/flutter/lib has no certificate acceptance callback', () => {
    const files = dartFiles(FLUTTER_LIB);
    expect(files.length).toBeGreaterThan(0);
    const offenders = files.filter((f) => /\bbadCertificateCallback\b|\bonBadCertificate\b/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
});
