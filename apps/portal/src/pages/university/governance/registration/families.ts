import type { Field, FieldValues } from '@/components/governed/FieldsDialog';
import { lines } from '@/components/governed/inputs';

/**
 * School-wide families. `section`, `browse` and `waitlist` need a programme key
 * and no route lists programme keys, so they are not offered.
 */
export const FAMILIES: Record<string, { label: string; fields: readonly Field[]; values: (v: FieldValues) => object }> = {
  workload: {
    label: 'Workload',
    fields: [
      { name: 'max_courses', label: 'Most courses', type: 'number' },
      { name: 'max_credit_hundredths', label: 'Most credit (hundredths)', type: 'number' },
    ],
    values: (v) => ({ max_courses: Number(v.max_courses), max_credit_hundredths: Number(v.max_credit_hundredths) }),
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
    label: 'Late transition',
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
