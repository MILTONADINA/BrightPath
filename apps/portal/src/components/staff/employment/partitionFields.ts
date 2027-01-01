/** The typed values of each partition, as the write route accepts them. */
import type { StaffDataPartition } from '@/lib/api/hr-employments';

export interface PartitionField {
  name: string;
  label: string;
  type?: 'date' | 'minor';
  options?: readonly string[];
  optional?: boolean;
  maxLength?: number;
}

export const PARTITION_FIELDS: Record<StaffDataPartition, readonly PartitionField[]> = {
  contact: [
    { name: 'phone', label: 'Phone', maxLength: 40 },
    { name: 'address_line', label: 'Address', optional: true, maxLength: 200 },
  ],
  identity: [
    { name: 'document_type', label: 'Document', options: ['national_id', 'passport', 'work_permit'] },
    { name: 'document_number', label: 'Document number', maxLength: 60 },
    { name: 'expires_on', label: 'Expires on', type: 'date', optional: true },
  ],
  safeguarding: [
    { name: 'check_outcome', label: 'Check outcome', options: ['clear', 'not_clear', 'pending'] },
    { name: 'checked_on', label: 'Checked on', type: 'date' },
  ],
  qualifications: [
    { name: 'title', label: 'Qualification', maxLength: 200 },
    { name: 'awarded_on', label: 'Awarded on', type: 'date', optional: true },
  ],
  health: [
    { name: 'accommodation', label: 'Accommodation needed', maxLength: 500 },
    { name: 'review_on', label: 'Review on', type: 'date', optional: true },
  ],
  conduct: [
    { name: 'record_kind', label: 'Kind of record', options: ['commendation', 'warning', 'grievance'] },
    { name: 'occurred_on', label: 'Happened on', type: 'date' },
  ],
  performance: [
    { name: 'rating', label: 'Rating', options: ['below', 'meets', 'exceeds'] },
    { name: 'reviewed_on', label: 'Reviewed on', type: 'date' },
  ],
  compensation: [
    { name: 'currency', label: 'Currency code (three letters)', maxLength: 3 },
    { name: 'pay_amount_minor', label: 'Amount in minor units (for example cents)', type: 'minor' },
    { name: 'pay_period', label: 'Paid per', options: ['month', 'week', 'day', 'hour'] },
  ],
  bank_tax: [
    { name: 'bank_name', label: 'Bank', maxLength: 120 },
    { name: 'account_number', label: 'Account number', maxLength: 40 },
    { name: 'tax_number', label: 'Tax number', optional: true, maxLength: 40 },
  ],
};

export function words(value: string): string {
  return value.replace(/_/g, ' ');
}

/** The values to send, or the fields that are not filled in correctly. */
export function readValues(partition: StaffDataPartition, draft: Record<string, string>) {
  const values: Record<string, string | number> = {};
  const errors: Record<string, string> = {};
  for (const field of PARTITION_FIELDS[partition]) {
    const text = (draft[field.name] ?? '').trim();
    if (!text) {
      if (!field.optional) errors[field.name] = `Enter: ${field.label.toLowerCase()}.`;
    } else if (field.type === 'minor') {
      if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text))) errors[field.name] = 'Enter a whole number.';
      else values[field.name] = Number(text);
    } else if (field.name === 'currency' && !/^[A-Z]{3}$/.test(text)) {
      errors[field.name] = 'Use a three letter code, for example KES.';
    } else values[field.name] = text;
  }
  return { values, errors };
}
