// Spec: features/feature-62-institution-model.md SC-001 (every acceptance
// criterion has its D1..D5 anchors). This file pins the D3/D4 JEST-CASE
// anchors owned by group g3-d3-d4-university-tvet-and-schema: each declared
// file must hold a top-level describe(requirement) with it(AC: title), so the
// Jest fullName is exactly "<requirement> <AC>: <title>" as the Test Coverage
// Map row names it. Written, not run (owner order 2026-11-10).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

interface Anchor {
  file: string;
  requirement: string;
  ac: string;
  title: string;
}

const anchor = (file: string, id: string, title: string): Anchor => ({
  file,
  requirement: `${id}-001`,
  ac: `${id}-AC-001`,
  title,
});

const T0498 = 'Two accreditors keep two competency vocabularies';
const T0499 =
  'Certification binds to the selected regulator, not a Kenyan default';
const T0500 =
  'Polytechnic programmes outside the example are governed by their own rules';
const T0502 = 'Correct tenant but another school or resource is denied';
const TFAC = 'Faculty drafts are idempotent, versioned and grant nothing';
const TDEP =
  'Department versions follow the structure model and preserve references';
const TAPP = 'An appointment is a fact that grants nothing and is rechecked';
const TREG =
  'Registration preparation never claims submission, eligibility or a licence';

/** D3 then D4 rows of the Test Coverage Map owned by this group. */
const GROUP_G3_ANCHORS: Anchor[] = [
  anchor('tvet/tvet.service.spec.ts', 'BP-BLUEPRINT-0498', T0498),
  anchor('tvet/tvet-edge-contracts.spec.ts', 'BP-BLUEPRINT-0499', T0499),
  anchor(
    'university/university-write.service.spec.ts',
    'BP-BLUEPRINT-0500',
    T0500,
  ),
  anchor('university/university.service.spec.ts', 'BP-BLUEPRINT-0502', T0502),
  anchor(
    'university/university-structure-pages.service.spec.ts',
    'BP-TERTIARY-FACULTY-VERSION',
    TFAC,
  ),
  anchor(
    'university/university-department-delete-race.spec.ts',
    'BP-TERTIARY-DEPARTMENT-VERSION',
    TDEP,
  ),
  anchor(
    'university/university-chair-program-coordinator.w010.spec.ts',
    'BP-TERTIARY-UNIT-APPOINT',
    TAPP,
  ),
  anchor(
    'university/university-professional-registration.service.spec.ts',
    'BP-PROFESSIONAL-REGISTRATION-PREPARE',
    TREG,
  ),
  anchor(
    'university/university.controller.spec.ts',
    'BP-BLUEPRINT-0502',
    T0502,
  ),
  anchor(
    'university/dto/faculty.dto.spec.ts',
    'BP-TERTIARY-FACULTY-VERSION',
    TFAC,
  ),
  anchor(
    'university/university.controller.spec.ts',
    'BP-TERTIARY-DEPARTMENT-VERSION',
    TDEP,
  ),
  anchor(
    'university/university-professional-registration.controller.spec.ts',
    'BP-PROFESSIONAL-REGISTRATION-PREPARE',
    TREG,
  ),
];

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

describe('SC-001 feature 62 D3/D4 anchors owned by g3 are present', () => {
  it.each(GROUP_G3_ANCHORS.map((a) => [`${a.file} :: ${a.ac}`, a] as const))(
    '%s',
    (_label, a) => {
      const anchorSpecPath = join(__dirname, '..', a.file);
      const source = readFileSync(anchorSpecPath, 'utf8');
      // Top-level describe (column 0) so no outer describe prefixes the fullName.
      expect(source).toMatch(
        new RegExp(
          `^describe\\('${escape(a.requirement)}', \\(\\) => \\{`,
          'm',
        ),
      );
      expect(source).toContain(`it('${a.ac}: ${a.title}'`);
    },
  );

  it('every anchor names a distinct (file, requirement) pair', () => {
    const keys = GROUP_G3_ANCHORS.map((a) => `${a.file}|${a.requirement}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(GROUP_G3_ANCHORS).toHaveLength(12);
  });
});
