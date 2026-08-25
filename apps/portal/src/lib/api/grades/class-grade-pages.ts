import { backendApi } from '../backendApi';
import { fetchAllNumberedRows, type PageMeta } from '../pagination';

const CLASS_GRADE_PAGE_SIZE = 100;

/** Exhaust the authoritative grade roster before a class-entry surface renders. */
export function fetchAllClassGradeRows<Row>(
  classId: string,
  subjectId: string,
  assessmentId: string,
): Promise<Row[]> {
  return fetchAllNumberedRows<Row>(
    async (page) => {
      const response = await backendApi.get<
        Row[] | { data: Row[]; meta?: PageMeta }
      >('/grades', {
        params: {
          classId,
          subjectId,
          assessmentId,
          page,
          limit: CLASS_GRADE_PAGE_SIZE,
        },
      });
      if (Array.isArray(response.data)) {
        return {
          data: response.data,
          // A short legacy page is complete. A full page without metadata is
          // indeterminate, so the shared walker fails closed.
          meta: {
            hasMore:
              response.data.length < CLASS_GRADE_PAGE_SIZE ? false : undefined,
          },
        };
      }
      return { data: response.data.data, meta: response.data.meta };
    },
    { resource: 'class grade entry rows' },
  );
}
