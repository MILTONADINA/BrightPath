// Form state for the feature 46 event editor and its mapping to the DTOs.
// Only DTO fields are produced; there is no audience, URL, password, payment
// flag, capacity, free-text location or timezone in the form at all.

import type {
  AlumniEventFieldsInput,
  AlumniEventVersion,
} from '@/lib/api/alumni-event-setup';
import type { ComparableFields } from './EventEditorStatus';
import { joinLocal, splitLocal } from './alumniEventLocalTime';

export interface AlumniEventEditorForm {
  title: string;
  event_type: string;
  description: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  location_ref_id: string;
  policy_version_id: string;
  fee_obligation_ref: string;
}

export const EMPTY_EDITOR_FORM: AlumniEventEditorForm = {
  title: '',
  event_type: '',
  description: '',
  startDate: '',
  startTime: '',
  endDate: '',
  endTime: '',
  location_ref_id: '',
  policy_version_id: '',
  fee_obligation_ref: '',
};

export function formFromVersion(version: AlumniEventVersion | null | undefined): AlumniEventEditorForm {
  if (!version) return EMPTY_EDITOR_FORM;
  const start = splitLocal(version.local_start);
  const end = splitLocal(version.local_end);
  return {
    title: version.title ?? '',
    event_type: version.event_type ?? '',
    description: version.description ?? '',
    startDate: start.date,
    startTime: start.time,
    endDate: end.date,
    endTime: end.time,
    location_ref_id: version.location_ref_id ?? '',
    policy_version_id: version.policy_version_id ?? '',
    fee_obligation_ref: version.fee_obligation_ref ?? '',
  };
}

export type EditorFields = AlumniEventFieldsInput & { title: string; event_type: string };

export function fieldsFromForm(form: AlumniEventEditorForm): EditorFields {
  const trim = (v: string) => (v.trim() === '' ? undefined : v.trim());
  return {
    title: form.title.trim(),
    event_type: form.event_type.trim(),
    description: trim(form.description),
    local_start: trim(joinLocal(form.startDate, form.startTime)),
    local_end: trim(joinLocal(form.endDate, form.endTime)),
    location_ref_id: trim(form.location_ref_id),
    policy_version_id: trim(form.policy_version_id),
    fee_obligation_ref: trim(form.fee_obligation_ref),
  };
}

export function sameForm(a: AlumniEventEditorForm, b: AlumniEventEditorForm): boolean {
  return (Object.keys(a) as Array<keyof AlumniEventEditorForm>).every((k) => a[k].trim() === b[k].trim());
}

/**
 * The update contract keeps the server value when a field is omitted and has
 * no way to clear one, so removing a value already saved is refused here
 * rather than silently kept.
 */
export function clearedFields(form: AlumniEventEditorForm, saved: AlumniEventEditorForm): string[] {
  const labels: Array<[keyof AlumniEventEditorForm, string]> = [
    ['description', 'description'],
    ['startDate', 'start date'],
    ['endDate', 'end date'],
    ['location_ref_id', 'place'],
    ['policy_version_id', 'registration policy'],
    ['fee_obligation_ref', 'fee obligation'],
  ];
  return labels.filter(([key]) => saved[key].trim() !== '' && form[key].trim() === '').map(([, label]) => label);
}

export function comparable(form: AlumniEventEditorForm): ComparableFields {
  return {
    title: form.title.trim(),
    start: joinLocal(form.startDate, form.startTime).replace('T', ' '),
    end: joinLocal(form.endDate, form.endTime).replace('T', ' '),
    place: form.location_ref_id,
    policy: form.policy_version_id,
    fee: form.fee_obligation_ref,
  };
}
