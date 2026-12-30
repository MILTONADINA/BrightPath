/**
 * Feature 96 FR-006 (BP-BLUEPRINT-0472-001) — minimum data only: learner
 * number, name, class (cohort), status; the period is chosen once. Extra
 * columns are refused (never guessed), no file input exists, and the request
 * carries only the backend DTO's minimum fields.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { RosterCohortOption } from '@/lib/api/learner-batches';
import {
  checkRosterRows,
  newRosterRow,
  parseRosterPaste,
  toLearnerBatchInput,
} from './roster-batch-model';
import { RosterBatchEntryGrid } from './RosterBatchEntryGrid';
import { RosterBatchFindings } from './RosterBatchFindings';
import { formatRosterBatchString, type RosterBatchT } from './roster-batch.strings';
import {
  ROSTER_CREATION_CASES,
  ROSTER_CLASS_NOT_SAVED_NOTICE,
  ROSTER_LEARNER_ONLY_NOTICE,
  rosterJourneyInput,
} from '../../../../e2e/roster-journey-input';

const t: RosterBatchT = (key, vars) => formatRosterBatchString(key, vars);
const COHORTS: RosterCohortOption[] = [
  { id: 'sec-7a', name: '7A', grade_level_id: 'g7', academic_year_id: 'y1', class_name: 'Grade 7' },
  { id: 'sec-x', name: 'X', grade_level_id: null, academic_year_id: null, class_name: null },
];

describe('feature96 FR-006 minimum data', () => {
  it('accepts 4 or 5 columns and refuses lines carrying extra data', () => {
    const { rows, findings } = parseRosterPaste(
      [
        'LN-1\tAmina\tOkafor\t7A',
        'LN-2,Kwame,Mensah,Grade 7 7A,enrolled',
        'LN-3\tAda\tObi\t7A\tenrolled\t2012-01-01\tguardian@example.org',
      ].join('\n'),
      COHORTS
    );
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.cohort_id === 'sec-7a')).toBe(true);
    expect(findings).toEqual([
      expect.objectContaining({ row: 3, key: 'findingColumns', blocking: true }),
    ]);
  });

  it('builds a request with only the minimum fields', () => {
    const input = toLearnerBatchInput(
      'intent',
      'org',
      'y1',
      [
        newRosterRow({
          learner_number: ' LN-1 ',
          first_name: 'Amina ',
          last_name: ' Okafor',
          cohort_id: 'sec-7a',
        }),
      ],
      COHORTS
    );
    expect(Object.keys(input).sort()).toEqual([
      'academic_year_id',
      'intent_id',
      'items',
      'organization_id',
    ]);
    expect(input.items[0]).toEqual({
      learner_number: 'LN-1',
      first_name: 'Amina',
      last_name: 'Okafor',
      status: 'enrolled',
    });
    expect(input.items[0]).not.toHaveProperty('class_section_id');
    expect(input.items[0]).not.toHaveProperty('grade_level_id');
  });

  it('flags missing fields and non-enrolled statuses, and says a given class is not saved instead of requiring one', () => {
    const findings = checkRosterRows(
      [
        newRosterRow({ learner_number: '', first_name: 'A', last_name: 'B', cohort_id: 'sec-7a' }),
        newRosterRow({
          learner_number: 'LN 2',
          first_name: 'A',
          last_name: 'B',
          cohort_text: '9Z',
        }),
        newRosterRow({
          learner_number: 'LN-3',
          first_name: 'A',
          last_name: 'B',
          cohort_id: 'sec-x',
        }),
        newRosterRow({
          learner_number: 'LN-4',
          first_name: 'A',
          last_name: 'B',
          cohort_id: 'sec-7a',
          status: 'withdrawn',
        }),
        newRosterRow({
          learner_number: 'LN-4',
          first_name: 'C',
          last_name: 'D',
          cohort_id: 'sec-7a',
        }),
      ],
      COHORTS
    );
    const keys = findings.map((f) => `${f.row}:${f.key}`);
    expect(keys).toEqual(
      expect.arrayContaining([
        '1:findingRequired',
        '2:findingLearnerNumber',
        '1:findingCohortNotSaved',
        '2:findingCohortNotSaved',
        '3:findingCohortNotSaved',
        '4:findingStatus',
        '5:findingDuplicateLocal',
      ])
    );
    expect(findings.find((f) => f.key === 'findingDuplicateLocal')?.blocking).toBe(false);
    // A class never blocks learner-only onboarding, known, unknown or without a grade.
    expect(
      findings.filter((f) => f.key === 'findingCohortNotSaved').every((f) => !f.blocking)
    ).toBe(true);
    expect(findings.some((f) => f.key === 'findingCohort' || f.key === 'findingCohortGrade')).toBe(
      false
    );
  });

  it('a school with no classes can validate: a row without a class has no class finding at all', () => {
    const findings = checkRosterRows(
      [newRosterRow({ learner_number: 'LN-9', first_name: 'Zawadi', last_name: 'Kamau' })],
      []
    );
    expect(findings).toEqual([]);
  });

  it.each(ROSTER_CREATION_CASES)(
    'R5 journey input: $label reaches the real parser and minimum-data request',
    ({ key, classText }) => {
      const input = rosterJourneyInput(`RUN${key}`, classText);
      const parsed = parseRosterPaste(input.paste, []);
      expect(parsed.findings).toEqual([]);
      expect(parsed.rows).toHaveLength(1);
      expect(parsed.rows[0]).toMatchObject({
        ...input.learner,
        cohort_id: '',
        cohort_text: classText,
      });
      const findings = checkRosterRows(parsed.rows, []);
      expect(findings).toEqual(
        classText
          ? [{ row: 1, key: 'findingCohortNotSaved', vars: { row: 1 }, blocking: false }]
          : []
      );
      expect(findings.some((finding) => finding.blocking)).toBe(false);
      if (classText) {
        render(<RosterBatchFindings findings={findings} t={t} />);
        expect(screen.getByRole('status')).toHaveTextContent(ROSTER_CLASS_NOT_SAVED_NOTICE);
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      }
      expect(toLearnerBatchInput('intent', 'org', 'period', parsed.rows, [])).toEqual({
        intent_id: 'intent',
        organization_id: 'org',
        academic_year_id: 'period',
        items: [input.learner],
      });
    }
  );

  it('R5 browser expectations match the learner-only and class-not-saved copy', () => {
    expect(t('learnerOnlyNotice')).toBe(ROSTER_LEARNER_ONLY_NOTICE);
    expect(t('findingCohortNotSaved', { row: 1 })).toBe(ROSTER_CLASS_NOT_SAVED_NOTICE);
  });

  it('renders no file input and no drop zone', () => {
    const { container } = render(
      <RosterBatchEntryGrid
        rows={[]}
        onRowsChange={vi.fn()}
        cohorts={COHORTS}
        disabled={false}
        t={t}
      />
    );
    expect(container.querySelector('input[type="file"]')).toBeNull();
    expect(container.querySelector('[ondrop], [data-dropzone]')).toBeNull();
  });
});
