import { isUuid } from '@/lib/clinical/clinical-paths';
import type { RecordMedicationOrderInput } from '@/lib/clinical/clinical-types';
import type { FormState } from './MedicationOrderPage';

const REF_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/;

export const isRef = (value: string) => REF_PATTERN.test(value.trim());

export function toOrderInput(form: FormState): RecordMedicationOrderInput | null {
  if (!isUuid(form.learner_id)) return null;
  if (!isRef(form.medication_ref) || !isRef(form.dose_instruction_ref)) return null;
  if (!isRef(form.safety_review_ref)) return null;
  return {
    learner_id: form.learner_id.trim(),
    medication_ref: form.medication_ref.trim(),
    dose_instruction_ref: form.dose_instruction_ref.trim(),
    safety_review_ref: form.safety_review_ref.trim(),
  };
}
