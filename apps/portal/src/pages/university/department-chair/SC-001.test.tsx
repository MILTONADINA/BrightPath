/**
 * features/feature-62 SC-001 row test (portal D4 share): every D4 anchor row
 * this group owns names a case that exists, with its exact title, in the
 * declared test file. The behaviour itself is proved by those cases.
 * Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const D4_ANCHORS: Array<{ file: string; describe: string; title: string }> = [
  {
    file: '../../tvet/CompetencyUnits.test.tsx',
    describe: 'CompetencyUnits',
    title: 'BP-BLUEPRINT-0498-AC-001: Two accreditors keep two competency vocabularies',
  },
  {
    file: '../../tvet/CompetencyAssessments.test.tsx',
    describe: 'CompetencyAssessments',
    title: 'BP-BLUEPRINT-0499-AC-001: Certification binds to the selected regulator, not a Kenyan default',
  },
  {
    file: './CourseOverviewTab.test.tsx',
    describe: 'CourseOverviewTab',
    title: 'BP-BLUEPRINT-0500-AC-001: Polytechnic programmes outside the example are governed by their own rules',
  },
  {
    file: './StaffAllocationTab.test.tsx',
    describe: 'StaffAllocationTab',
    title: 'BP-TERTIARY-UNIT-APPOINT-AC-001: An appointment is a fact that grants nothing and is rechecked',
  },
];

describe('SC-001 feature-62 portal D4 anchors', () => {
  it.each(D4_ANCHORS)('$describe $title is declared in $file', ({ file, describe: name, title }) => {
    const anchorSpecPath = fileURLToPath(new URL(file, import.meta.url));
    const source = readFileSync(anchorSpecPath, 'utf8');
    expect(source).toContain(`describe('${name}'`);
    expect(source).toContain(`it('${title}'`);
  });
});
