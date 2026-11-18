import type { CohortProfilesApproveSignalInventoryDto } from './dto/cohort-profiles-signals.dto';

/**
 * Signal-inventory approval rules (feature 08 FR-004, FR-008, INV-SEC-005).
 * Pure. A field or label whose name denotes personal, credential, learner,
 * payment or free-text data is unapproved; a label (or category field) without
 * a small closed value set is unbounded cardinality. Labels may never carry
 * identifiers: opaque ids are fields, never metric labels (LB-26).
 */
export const MAX_LABEL_VALUES = 20;
export const MAX_CATEGORY_VALUES = 50;

const FORBIDDEN_TOKENS = new Set([
  'email',
  'mail',
  'phone',
  'msisdn',
  'mobile',
  'ip',
  'ipaddress',
  'useragent',
  'ua',
  'token',
  'jwt',
  'password',
  'secret',
  'credential',
  'cookie',
  'otp',
  'learner',
  'student',
  'pupil',
  'guardian',
  'parent',
  'name',
  'dob',
  'birth',
  'payment',
  'card',
  'pan',
  'iban',
  'account',
  'body',
  'payload',
  'message',
  'exception',
  'stack',
  'text',
  'address',
  'url',
  'query',
]);

function tokens(name: string): string[] {
  const lower = name.toLowerCase();
  return [...lower.split(/[_.-]+/), lower.replace(/[_.-]+/g, '')];
}

export function isForbiddenSignalName(name: string): boolean {
  return tokens(name).some((t) => FORBIDDEN_TOKENS.has(t));
}

function isIdentifierName(name: string): boolean {
  const parts = name.toLowerCase().split(/[_.-]+/);
  return (
    parts.includes('id') || parts.includes('ids') || parts.includes('uuid')
  );
}

export type InventoryRefusal =
  | { code: 'FIELD_UNAPPROVED'; name: string }
  | { code: 'CARDINALITY_UNBOUNDED'; name: string };

export function validateSignalInventory(
  dto: CohortProfilesApproveSignalInventoryDto,
): InventoryRefusal | null {
  const names = new Set<string>();
  for (const field of dto.fields) {
    if (isForbiddenSignalName(field.name) || names.has(field.name))
      return { code: 'FIELD_UNAPPROVED', name: field.name };
    names.add(field.name);
    if (field.transform === 'CATEGORY') {
      const values = field.allowed_values ?? [];
      if (values.length < 1 || values.length > MAX_CATEGORY_VALUES)
        return { code: 'CARDINALITY_UNBOUNDED', name: field.name };
    }
  }
  for (const label of dto.labels) {
    if (isForbiddenSignalName(label.name) || names.has(label.name))
      return { code: 'FIELD_UNAPPROVED', name: label.name };
    names.add(label.name);
    if (isIdentifierName(label.name))
      return { code: 'CARDINALITY_UNBOUNDED', name: label.name };
    const values = new Set(label.allowed_values);
    if (values.size < 1 || values.size > MAX_LABEL_VALUES)
      return { code: 'CARDINALITY_UNBOUNDED', name: label.name };
  }
  return null;
}
