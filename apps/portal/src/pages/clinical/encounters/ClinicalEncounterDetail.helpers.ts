import { ENCOUNTER_STATUS_LABELS, type ClinicalEncounter } from '@/lib/clinical/clinical-types';
import {
  clinicalMeasure,
  clinicalStatusLabel,
  clinicalText,
  clinicalYesNo,
} from '@/lib/clinical/clinical-unknown-state';

export function encounterFields(encounter: ClinicalEncounter): Array<[string, string]> {
  return [
    ['Visit date', clinicalText(encounter.visit_date)],
    ['Visit time', clinicalText(encounter.visit_time)],
    ['Status', clinicalStatusLabel(encounter.status, ENCOUNTER_STATUS_LABELS)],
    ['Reason for visit', clinicalText(encounter.complaint)],
    ['Assessment', clinicalText(encounter.diagnosis)],
    ['Care given', clinicalText(encounter.treatment)],
    ['Temperature', clinicalMeasure(encounter.temperature, '°C')],
    ['Weight', clinicalMeasure(encounter.weight, 'kg')],
    ['Blood pressure', clinicalText(encounter.blood_pressure)],
    ['Referred to', clinicalText(encounter.referred_to)],
    [
      'Returned to class',
      clinicalYesNo(encounter.return_to_class, { yes: 'Yes', no: 'No' }),
    ],
    ['Notes', clinicalText(encounter.notes)],
  ];
}
