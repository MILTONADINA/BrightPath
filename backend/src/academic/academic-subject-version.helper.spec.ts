import {
  assertSubjectCodeAvailable,
  isSelectableForNewWork,
  normalizeSubjectCode,
  planSubjectArchive,
  planSubjectSupersession,
  type SubjectVersionRef,
} from './academic-subject-version.helper';

const SCHOOL_S1 = '11111111-1111-4111-8111-111111111111';
const SCHOOL_S2 = '22222222-2222-4222-8222-222222222222';

const mathS1: SubjectVersionRef = {
  id: 'sub-math-s1',
  organization_id: SCHOOL_S1,
  code: 'MATH101',
  name: 'Mathematics',
  curriculum_version: 'v1',
  status: 'active',
  version: 1,
};

describe('BP-ACADEMIC-SUBJECT-001 subject definition policy (feature-24 FR-013)', () => {
  describe('BP-ACADEMIC-SUBJECT-AC-001 duplicate code/name, curriculum-version change and in-use archive', () => {
    it('refuses a duplicate code in one school after trim, case and whitespace normalisation', () => {
      expect(normalizeSubjectCode('  math  101 ')).toBe('MATH 101');
      expect(() =>
        assertSubjectCodeAvailable([mathS1], {
          organization_id: SCHOOL_S1,
          code: 'math101',
        }),
      ).toThrow('Subject code is already in use in this school');
      expect(() =>
        assertSubjectCodeAvailable([mathS1], {
          organization_id: SCHOOL_S1,
          code: ' MATH101 ',
        }),
      ).toThrow('Subject code is already in use in this school');
      expect(() =>
        assertSubjectCodeAvailable([mathS1], {
          organization_id: SCHOOL_S1,
          code: 'ENG101',
        }),
      ).not.toThrow();
    });

    it('treats the same code in a sibling school as independent', () => {
      const sibling: SubjectVersionRef = {
        ...mathS1,
        organization_id: SCHOOL_S2,
      };
      expect(() =>
        assertSubjectCodeAvailable([sibling], {
          organization_id: SCHOOL_S1,
          code: 'MATH101',
        }),
      ).not.toThrow();
    });

    it('frees an archived code for reuse in the same school', () => {
      const archived: SubjectVersionRef = { ...mathS1, status: 'archived' };
      expect(() =>
        assertSubjectCodeAvailable([archived], {
          organization_id: SCHOOL_S1,
          code: 'MATH101',
        }),
      ).not.toThrow();
    });

    it('supersedes a curriculum version by keeping the prior row and linking back to it', () => {
      const plan = planSubjectSupersession(mathS1, {
        name: 'Mathematics',
        curriculum_version: 'v2',
      });
      expect(plan).toEqual({
        next_version: 2,
        prior_version_id: 'sub-math-s1',
        prior_status: 'superseded',
        prior_row_deleted: false,
      });
    });

    it('refuses a supersession with a blank curriculum version', () => {
      expect(() =>
        planSubjectSupersession(mathS1, {
          name: 'Mathematics',
          curriculum_version: '  ',
        }),
      ).toThrow('Subject name and curriculum version are required');
    });

    it('archives an in-use subject as a status change that deletes nothing, so grade references still resolve', () => {
      expect(planSubjectArchive(mathS1)).toEqual({
        status: 'archived',
        row_deleted: false,
      });
      const archived: SubjectVersionRef = { ...mathS1, status: 'archived' };
      expect(isSelectableForNewWork(archived)).toBe(false);
      expect(() => planSubjectArchive(archived)).toThrow(
        'Subject is already archived',
      );
    });

    it('stops a superseded subject from being chosen for new work', () => {
      const superseded: SubjectVersionRef = { ...mathS1, status: 'superseded' };
      expect(isSelectableForNewWork(superseded)).toBe(false);
      expect(isSelectableForNewWork(mathS1)).toBe(true);
    });
  });

  describe('BP-BLUEPRINT-0351-R02-AC-001 CBC, KCSE, WAEC and term examples do not configure an unrelated institution', () => {
    it('gives no subject a default curriculum version: a supersession without an explicit value is refused', () => {
      const unversioned: SubjectVersionRef = {
        ...mathS1,
        curriculum_version: null,
      };
      expect(() =>
        planSubjectSupersession(unversioned, {
          name: 'Mathematics',
          curriculum_version: '',
        }),
      ).toThrow('Subject name and curriculum version are required');
    });
  });
});
