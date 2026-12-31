/**
 * Feature 24 SV-6: the level-structure screen reads its variant choices from the
 * school list. A transport stub answers that one path here and passes every
 * other read on.
 */
type Get = (url: string, config?: unknown) => unknown;

export const SCHOOL_VARIANTS_PATH = '/academic/institution-schema-variants/in-force';

export const withSchoolVariants = (get: Get, choices: () => object[]): Get => (url, config) =>
  url === SCHOOL_VARIANTS_PATH
    ? Promise.resolve({ data: { success: true, data: { data: choices(), meta: { nextCursor: null, complete: true }, institution_type: 'PRIMARY' } } })
    : get(url, config);
