/** Feature 33 FR-029: how an entry procedure's values read on screen. */
import type { EntryField, EntryProcedureDraft } from '@/hooks/useSecurityEntryProcedures';

export const ENTRY_FIELD_LABELS: Record<EntryField, string> = {
  id_document_number: 'Identity document number',
  phone: 'Phone',
  email: 'Email',
};

export function describeEntryProcedure(value: {
  required_fields: EntryProcedureDraft['required_fields'];
  retention_class: string;
  day_boundary_minutes: number;
}) {
  const fields =
    value.required_fields.map((f) => ENTRY_FIELD_LABELS[f]).join(', ') || 'no extra field';
  return `Asks for ${fields}. Retention class ${value.retention_class}. Visitor day starts at minute ${value.day_boundary_minutes}.`;
}
