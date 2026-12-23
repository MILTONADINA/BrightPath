/**
 * Feature 41 FR-009.a: the committed capability id list is exactly what the
 * backend sources generate, so no test stand-in can drift from the server.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { EMITTABLE_CAPABILITY_IDS, emittable } from '../support/capability-stand-in';

const generator = path.resolve(__dirname, '../../../../../scripts/generate-portal-capability-ids.mjs');

describe('the generated capability id list', () => {
  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: is fresh against the role catalogue and the platform routes', () => {
    expect(execFileSync(process.execPath, [generator, '--check'], { encoding: 'utf8' })).toContain('is fresh');
  });

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: the stand-in drops an id the server never emits', () => {
    expect(EMITTABLE_CAPABILITY_IDS.has('BP-ACADEMIC-COHORT-001')).toBe(true);
    expect([...emittable(['BP-ACADEMIC-COHORT-001', 'academic.cohort.supersede'])]).toEqual([
      'BP-ACADEMIC-COHORT-001',
    ]);
  });
});
