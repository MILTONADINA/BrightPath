export interface Field {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'select' | 'check';
  options?: ReadonlyArray<{ value: string; label: string }>;
  optional?: boolean;
  helper?: string;
  multiline?: boolean;
}
export type FieldValues = Record<string, string>;

/** One entry per line; blank lines are dropped. */
export const lines = (value: string | undefined): string[] =>
  (value ?? '').split('\n').map((line) => line.trim()).filter(Boolean);

export interface Family {
  label: string;
  /** Chosen per programme key, from the server's list. */
  perProgramme?: boolean;
  fields: readonly Field[];
  values: (v: FieldValues) => object;
}

export const FAMILIES: Record<string, Family> = {
  workload: {
    label: 'Workload',
    fields: [
      { name: 'max_courses', label: 'Most courses', type: 'number' },
      { name: 'max_credit_hundredths', label: 'Most credit (hundredths)', type: 'number' },
    ],
    values: (v) => ({ max_courses: Number(v.max_courses), max_credit_hundredths: Number(v.max_credit_hundredths) }),
  },
  section: {
    label: 'Sections',
    perProgramme: true,
    fields: [
      {
        name: 'mode', label: 'Section choice', type: 'select',
        options: [
          { value: 'learner_choice', label: 'Learner chooses' },
          { value: 'administrator_placement', label: 'Administrator places' },
        ],
      },
    ],
    values: (v) => ({ mode: v.mode }),
  },
  browse: {
    label: 'Browsing',
    perProgramme: true,
    fields: [{ name: 'categories', label: 'Categories', multiline: true, helper: 'One per line' }],
    values: (v) => ({ categories: lines(v.categories) }),
  },
  waitlist: {
    label: 'Waitlist',
    perProgramme: true,
    fields: [{ name: 'offer_expiry_hours', label: 'Offer expires after (hours)', type: 'number' }],
    values: (v) => ({ offer_expiry_hours: Number(v.offer_expiry_hours) }),
  },
  registration: {
    label: 'Registration load',
    fields: [
      { name: 'load_limits', label: 'Load limits', multiline: true, helper: 'One per line: name=number' },
      { name: 'accommodation_authority', label: 'Accommodation authority', optional: true },
    ],
    values: (v) => ({
      load_limits: Object.fromEntries(lines(v.load_limits).map((line) => {
        const [name, limit] = line.split('=');
        return [name.trim(), Number(limit)];
      })),
      accommodation_authority: v.accommodation_authority?.trim() || null,
    }),
  },
  late_transition: {
    label: 'Late changes',
    fields: [
      { name: 'drop', label: 'Late drop', type: 'check' },
      { name: 'swap', label: 'Late swap', type: 'check' },
      { name: 'academic_notation', label: 'Academic notation', optional: true },
      { name: 'notice_decision_required', label: 'Notice decision required', type: 'check' },
      { name: 'refund_decision_required', label: 'Refund decision required', type: 'check' },
    ],
    values: (v) => ({
      transition_kinds: ['drop', 'swap'].filter((kind) => v[kind] === 'true'),
      academic_notation: v.academic_notation?.trim() || null,
      notice_decision_required: v.notice_decision_required === 'true',
      refund_decision_required: v.refund_decision_required === 'true',
    }),
  },
};
