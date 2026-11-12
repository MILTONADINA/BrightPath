/** The approved per-assignment submission formats (BLUEPRINT span 1092). */
export const LMS_SUBMISSION_FORMATS = [
  'text_entry',
  'external_link',
  'file_upload',
  'online_quiz',
] as const;

export type LmsSubmissionFormat = (typeof LMS_SUBMISSION_FORMATS)[number];

/** The payload type an attempt version carries for each format. */
export const LMS_PAYLOAD_TYPE_FOR_FORMAT = {
  text_entry: 'text',
  external_link: 'link',
  file_upload: 'file',
} as const;

export type LmsPayloadType = 'text' | 'link' | 'file';
