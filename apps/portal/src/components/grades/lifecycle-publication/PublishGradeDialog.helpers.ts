import { GRADE_PUBLICATION_AUDIENCES } from '@/lib/api/academic-publication/grade-publication';

export const AUDIENCE_LABEL: Record<(typeof GRADE_PUBLICATION_AUDIENCES)[number], string> = {
  AUTHORIZED_STAFF: "This school's authorized staff only",
};
