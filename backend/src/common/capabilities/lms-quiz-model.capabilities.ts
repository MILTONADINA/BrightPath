/**
 * Capability ids for the BPB-LMS-QUIZ-MODEL operations
 * (features/feature-71-lms-quiz-model.md, Data Ownership & Isolation).
 *
 * Grants are deny-by-default under OWNER-GRANT-001: no role label, role array or
 * hierarchy rank confers any of these. An operation gated by one refuses until a
 * grant source answers for the caller (see LmsQuizCapabilityGrantPort in
 * backend/src/assessments/lms-quiz-model-ports.ts).
 */
export const LMS_QUIZ_CAPABILITIES = [
  'lms.quiz.author',
  'lms.quiz.key.write',
  'lms.quiz.key.read',
] as const;

export type LmsQuizCapability = (typeof LMS_QUIZ_CAPABILITIES)[number];
