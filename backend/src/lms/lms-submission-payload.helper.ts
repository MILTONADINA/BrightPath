import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LMS_PAYLOAD_TYPE_FOR_FORMAT,
  type LmsPayloadType,
  type LmsSubmissionFormat,
} from './lms-submission-format.constants';
import { LMS_TEXT_HARD_CEILING } from './lms-assignment-policy.helper';

export const LMS_LINK_MAX_LENGTH = 2048;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HTML_TAG = /<\/?[a-z][^>]*>|<!--/i;

/** The payload members a request may carry; their types are checked here, not by the DTO. */
export interface LmsPayloadInput {
  text?: unknown;
  link?: unknown;
  file_id?: unknown;
}

export interface LmsPayloadPolicy {
  submission_format: string;
  text_max_chars: number | null;
}

export type LmsValidPayload =
  | { payload_type: 'text'; text_content: string }
  | { payload_type: 'link'; link_url: string }
  | { payload_type: 'file'; file_id: string };

export type LmsPayloadRefusal =
  | 'empty'
  | 'competing_payloads'
  | 'wrong_type'
  | 'format_not_submittable'
  | 'text_too_long'
  | 'html_in_text'
  | 'link_invalid'
  | 'file_id_invalid'
  | 'client_capture_invalid';

function refuse(reason: LmsPayloadRefusal): never {
  throw new DomainException(
    ErrorCode.SUBMISSION_PAYLOAD_INVALID,
    'Your submission could not be accepted. Check it matches what this assignment asks for and try again. Your draft is kept.',
    { reason },
  );
}

const present = (value: unknown) => value !== undefined && value !== null;

function expectedType(format: string): LmsPayloadType {
  const type = (
    LMS_PAYLOAD_TYPE_FOR_FORMAT as Record<string, LmsPayloadType | undefined>
  )[format];
  if (!type) return refuse('format_not_submittable');
  return type;
}

/**
 * FR-006: the approved format needs exactly one matching text value, validated external
 * resource or opaque file id. Empty, wrong-type and competing payloads fail before any
 * commit. No composite is configurable, so no composite is ever accepted.
 */
export function validateLmsSubmissionPayload(
  input: LmsPayloadInput,
  policy: LmsPayloadPolicy,
): LmsValidPayload {
  const payload = validateLmsDraftPayload(input, policy);
  if (!payload) return refuse('empty');
  return payload;
}

/** A draft may hold nothing yet (null); anything it does hold must still be valid. */
export function validateLmsDraftPayload(
  input: LmsPayloadInput,
  policy: LmsPayloadPolicy,
): LmsValidPayload | null {
  const members = (
    [
      ['text', input.text],
      ['link', input.link],
      ['file', input.file_id],
    ] as const
  ).filter(([, value]) => present(value));
  const expected = expectedType(
    policy.submission_format as LmsSubmissionFormat,
  );
  if (members.length > 1) return refuse('competing_payloads');
  if (members.length === 0) return null;
  const [type, value] = members[0];
  if (type !== expected) return refuse('wrong_type');
  if (type === 'text') return validateText(value, policy);
  if (type === 'link') return validateLink(value);
  if (typeof value !== 'string' || !UUID.test(value)) {
    return refuse('file_id_invalid');
  }
  return { payload_type: 'file', file_id: value };
}

function validateText(
  value: unknown,
  policy: LmsPayloadPolicy,
): LmsValidPayload {
  if (typeof value !== 'string') return refuse('wrong_type');
  if (value.trim() === '') return refuse('empty');
  const ceiling = Math.min(
    policy.text_max_chars ?? LMS_TEXT_HARD_CEILING,
    LMS_TEXT_HARD_CEILING,
  );
  if (value.length > ceiling) return refuse('text_too_long');
  if (HTML_TAG.test(value)) return refuse('html_in_text');
  return { payload_type: 'text', text_content: value };
}

function validateLink(value: unknown): LmsValidPayload {
  if (typeof value !== 'string') return refuse('wrong_type');
  if (value.trim() === '') return refuse('empty');
  if (value.length > LMS_LINK_MAX_LENGTH) return refuse('link_invalid');
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return refuse('link_invalid');
  }
  // Syntactic only: the server never fetches the link (no SSRF surface).
  if (
    url.protocol !== 'https:' ||
    url.hostname === '' ||
    url.username !== '' ||
    url.password !== ''
  ) {
    return refuse('link_invalid');
  }
  return { payload_type: 'link', link_url: value };
}

/**
 * The device capture time, retained beside the authoritative receipt and never replacing
 * it. Absent is fine; present it must be an ISO instant.
 */
export function parseClientCapturedAt(value: unknown): Date | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return refuse('client_capture_invalid');
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime()) || !/^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return refuse('client_capture_invalid');
  }
  return parsed;
}
