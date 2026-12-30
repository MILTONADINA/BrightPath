import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LmsContentRefusal } from './lms-content.helper';

interface RefusalMapping {
  code: ErrorCode;
  message: string;
  field?: string;
}

const METADATA = ErrorCode.LMS_MATERIAL_METADATA_INVALID;
const SOURCE = ErrorCode.LMS_MATERIAL_SOURCE_CONFLICT;
const EXTERNAL = ErrorCode.LMS_EXTERNAL_RESOURCE_REFUSED;
const ANCHOR = ErrorCode.LMS_MATERIAL_ANCHOR_INVALID;
const DENIED = ErrorCode.LMS_MATERIAL_PUBLICATION_DENIED;

/**
 * Refusal -> registered ErrorCode. Messages are fixed text and never echo a
 * submitted value; `details` carries only the refusal name and the failing field.
 */
const MAPPING: Readonly<Record<LmsContentRefusal, RefusalMapping>> = {
  ANCHOR_MISSING: {
    code: ANCHOR,
    message: 'Choose exactly one: a course, or a class and subject.',
  },
  ANCHOR_BOTH: {
    code: ANCHOR,
    message: 'Choose exactly one: a course, or a class and subject.',
  },
  ANCHOR_INCOMPLETE: {
    code: ANCHOR,
    message: 'A class anchor needs its subject, and a subject needs its class.',
  },
  ANCHOR_CROSS_SCHOOL: {
    code: ANCHOR,
    message: 'The class and subject belong to different schools.',
  },
  POLICY_NOT_CONFIGURED: {
    code: ErrorCode.LMS_CONTENT_POLICY_NOT_CONFIGURED,
    message: 'This school has not configured its content policy yet.',
  },
  POLICY_INVALID: {
    code: ErrorCode.LMS_CONTENT_POLICY_INVALID,
    message:
      'The content policy needs unique categories, approved language tags and limits within range.',
  },
  POLICY_TEXT_UNSAFE: {
    code: ErrorCode.LMS_CONTENT_POLICY_INVALID,
    message: 'Category names may not contain markup or control characters.',
    field: 'categories',
  },
  POLICY_BASE_VERSION_STALE: {
    code: ErrorCode.LMS_CONTENT_POLICY_VERSION_CONFLICT,
    message:
      'The content policy changed since you loaded it. Reload and try again.',
  },
  CATEGORY_INVALID: {
    code: METADATA,
    message: 'The category is not on the approved list.',
    field: 'category',
  },
  LOCALE_INVALID: {
    code: METADATA,
    message: 'The description language is not approved.',
    field: 'description_locale',
  },
  DESCRIPTION_TOO_SHORT: {
    code: METADATA,
    message: 'The description is shorter than the approved minimum.',
    field: 'description',
  },
  DESCRIPTION_TOO_LONG: {
    code: METADATA,
    message: 'The description is longer than the approved maximum.',
    field: 'description',
  },
  TEXT_UNSAFE: {
    code: METADATA,
    message: 'Text may not contain markup or control characters.',
    field: 'text',
  },
  SOURCE_MISSING: {
    code: SOURCE,
    message: 'Provide exactly one source for this material type.',
  },
  SOURCE_BOTH: {
    code: SOURCE,
    message: 'Provide exactly one source, not both.',
  },
  SOURCE_TYPE_MISMATCH: {
    code: SOURCE,
    message: 'This material type does not allow that kind of source.',
  },
  SOURCE_OBJECT_REFERENCE_INVALID: {
    code: SOURCE,
    message: 'An object source must be an accepted file reference.',
  },
  EXTERNAL_MALFORMED: {
    code: EXTERNAL,
    message: 'The link is not a valid web address.',
    field: 'external_url',
  },
  EXTERNAL_SCHEME: {
    code: EXTERNAL,
    message: 'Only secure (https) links are accepted.',
    field: 'external_url',
  },
  EXTERNAL_CREDENTIALS: {
    code: EXTERNAL,
    message: 'Links may not carry credentials.',
    field: 'external_url',
  },
  EXTERNAL_PORT: {
    code: EXTERNAL,
    message: 'Links may not name a port.',
    field: 'external_url',
  },
  EXTERNAL_NOT_APPROVED: {
    code: EXTERNAL,
    message: "This link is not on your school's approved list.",
    field: 'external_url',
  },
  EXTERNAL_REDIRECT: {
    code: EXTERNAL,
    message: 'Links that redirect elsewhere are not accepted.',
    field: 'external_url',
  },
  EXTERNAL_TRACKING: {
    code: EXTERNAL,
    message: 'Links with tracking parameters are not accepted.',
    field: 'external_url',
  },
  EXTERNAL_AGE_SAFETY: {
    code: EXTERNAL,
    message: 'This destination has no age and safety approval.',
    field: 'external_url',
  },
  EXTERNAL_ACCESSIBILITY: {
    code: EXTERNAL,
    message: 'This destination has no accessibility approval.',
    field: 'external_url',
  },
  EXTERNAL_UNAVAILABLE: {
    code: EXTERNAL,
    message: 'This destination is currently unavailable.',
    field: 'external_url',
  },
  GUARDIAN_NOT_ENABLED: { code: DENIED, message: 'Not available.' },
  GUARDIAN_RELATIONSHIP_REMOVED: { code: DENIED, message: 'Not available.' },
  GUARDIAN_GRANT_MISSING: { code: DENIED, message: 'Not available.' },
  GUARDIAN_GRANT_WRONG_SCHOOL: { code: DENIED, message: 'Not available.' },
  GUARDIAN_GRANT_WRONG_PURPOSE: { code: DENIED, message: 'Not available.' },
  GUARDIAN_GRANT_WRONG_SUBJECT: { code: DENIED, message: 'Not available.' },
  GUARDIAN_GRANT_REVOKED: { code: DENIED, message: 'Not available.' },
  PUBLICATION_STATE_INVALID: {
    code: ErrorCode.LMS_MATERIAL_VERSION_CONFLICT,
    message: 'That change is not allowed from the material’s current state.',
  },
  PUBLICATION_BASE_VERSION_STALE: {
    code: ErrorCode.LMS_MATERIAL_VERSION_CONFLICT,
    message: 'The material changed since you loaded it. Reload and try again.',
  },
  PUBLICATION_STAFF_AUTHORITY_STALE: {
    code: DENIED,
    message:
      'The author’s staff assignment changed. Re-confirm the draft first.',
  },
  PUBLICATION_REVIEWER_NOT_SEPARATE: {
    code: DENIED,
    message: 'A reviewer other than the author must review this material.',
  },
};

export function lmsRefusalToException(
  refusal: LmsContentRefusal,
): DomainException {
  const mapping = MAPPING[refusal];
  return new DomainException(mapping.code, mapping.message, {
    reason: refusal,
    ...(mapping.field ? { field: mapping.field } : {}),
  });
}
