/**
 * Feature 87 (tertiary examination) capability vocabulary. A capability is the
 * authority a route needs; role labels never create it. Grants are deny-by-default
 * under OWNER-GRANT-001: until a grant source exists, every gated operation refuses.
 */
export const UNIVERSITY_EXAM_CAPABILITIES = [
  'EXAM_PERIOD_ADMINISTER',
  'EXAM_CONFIG_ADMINISTER',
  'EXAM_SCHEDULE_PUBLISH',
  'EXAM_SEAT_RESERVE',
  'EXAM_ATTENDANCE_RECORD',
  'EXAM_SEAT_PLAN_PUBLISH',
  'EXAM_INVIGILATOR_ADMINISTER',
  'EXAM_REGISTRATION_DECIDE',
  'EXAM_ACCOMMODATION_DECIDE',
  'EXAM_ELIGIBILITY_DECIDE',
  'EXAM_INTEGRITY_DECIDE',
  'EXAM_RESULT_RECORD',
  'EXAM_RESULT_MODERATE',
  'EXAM_RESULT_PUBLISH',
] as const;

export type UniversityExamCapability =
  (typeof UNIVERSITY_EXAM_CAPABILITIES)[number];
