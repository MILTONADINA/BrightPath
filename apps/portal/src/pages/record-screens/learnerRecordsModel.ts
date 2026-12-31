/** Feature 03 learner record families: fields, wire shapes and prefill. */
export type LearnerFamily = 'student-achievement' | 'student-certificate' | 'sports-team-membership';

export interface LearnerRecordRow {
  version_id: string;
  record_id: string;
  school_id: string;
  student_id: string;
  version: number;
  action: 'SET' | 'REVOKE';
  reason: string | null;
  drafted_at: string;
  published_at: string | null;
  content?: Record<string, string | number | null | undefined>;
  /** On a draft only. */
  drafted_by_name?: string;
  in_force?: { version: number; content?: Record<string, string | number | null | undefined> };
}

export interface FieldSpec {
  name: string;
  label: string;
  required?: boolean;
  type?: 'date' | 'number' | 'team';
  maxLength?: number;
}

export const FAMILIES: Record<
  LearnerFamily,
  {
    title: string;
    contentKey: 'achievement' | 'certificate' | 'membership';
    draftKey:
      | 'LearnerRecordController_draftAchievement'
      | 'LearnerRecordController_draftCertificate'
      | 'LearnerRecordController_draftMembership';
    fields: FieldSpec[];
  }
> = {
  'student-achievement': {
    title: 'Achievements',
    contentKey: 'achievement',
    draftKey: 'LearnerRecordController_draftAchievement',
    fields: [
      { name: 'achievement_type', label: 'Type of achievement', required: true, maxLength: 100 },
      { name: 'title', label: 'Title', required: true, maxLength: 255 },
      { name: 'achievement_date', label: 'Date', required: true, type: 'date' },
      { name: 'description', label: 'Description', maxLength: 2000 },
      { name: 'award_name', label: 'Award', maxLength: 255 },
      { name: 'competition_level', label: 'Competition level', maxLength: 50 },
      { name: 'position', label: 'Finishing position', maxLength: 50 },
    ],
  },
  'student-certificate': {
    title: 'Certificates',
    contentKey: 'certificate',
    draftKey: 'LearnerRecordController_draftCertificate',
    fields: [
      { name: 'certificate_type', label: 'Type of certificate', required: true, maxLength: 100 },
      { name: 'title', label: 'Title', required: true, maxLength: 255 },
      { name: 'description', label: 'Description', maxLength: 2000 },
      { name: 'valid_until', label: 'Valid until', type: 'date' },
      { name: 'certificate_number', label: 'Certificate number given by the school', maxLength: 100 },
    ],
  },
  'sports-team-membership': {
    title: 'Team membership',
    contentKey: 'membership',
    draftKey: 'LearnerRecordController_draftMembership',
    fields: [
      { name: 'team_id', label: 'Team', required: true, type: 'team' },
      { name: 'position', label: 'Position in the team', maxLength: 100 },
      { name: 'jersey_number', label: 'Jersey number', type: 'number' },
      { name: 'joined_date', label: 'Joined on', type: 'date' },
    ],
  },
};

/** The stored content of a row as form values (`finishing_position` is drafted as `position`). */
export function formValuesOf(family: LearnerFamily, row: LearnerRecordRow): Record<string, string> {
  const content = row.content ?? {};
  return Object.fromEntries(
    FAMILIES[family].fields.map((field) => {
      const key = family === 'student-achievement' && field.name === 'position' ? 'finishing_position' : field.name;
      const value = String(content[key] ?? '');
      return [field.name, field.type === 'date' ? value.slice(0, 10) : value];
    }),
  );
}

export function contentOf(family: LearnerFamily, values: Record<string, string>): object {
  return Object.fromEntries(
    FAMILIES[family].fields
      .filter((field) => (values[field.name] ?? '').trim() !== '')
      .map((field) => [field.name, field.type === 'number' ? Number(values[field.name]) : values[field.name].trim()]),
  );
}

/** Stored achievement fields the form does not show. */
export function keptOf(row: LearnerRecordRow | null): Record<string, string | number> {
  return Object.fromEntries(
    ['academic_year_id', 'term_id'].flatMap((key) => {
      const value = row?.content?.[key];
      return value ? [[key, value]] : [];
    }),
  );
}
