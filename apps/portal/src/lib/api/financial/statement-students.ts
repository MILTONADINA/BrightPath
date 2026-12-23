import { backendApi } from '../backend-api-client';
import { fetchAllRows, unwrapPage } from '../pagination';

export interface StatementStudent {
  id: string;
  admission_number: string;
  profiles: { full_name: string; email: string; school_id: string };
}

/** Load every student available to the account-statement selector. */
export function fetchStudentsForStatements(
  schoolId: string,
): Promise<StatementStudent[]> {
  return fetchAllRows<StatementStudent>((after) =>
    backendApi.get<StatementStudent[]>('/finance/students/list-for-statements', {
      params: { school_id: schoolId, limit: 100, ...(after ? { after } : {}) },
    })
  );
}

export interface StatementStudentPage {
  students: StatementStudent[];
  /** Null only when the server said there is no further page. */
  nextCursor: string | null;
}

/**
 * One keyset page of the learners of the caller's granted schools. An answer
 * that does not say whether there is more is refused, never read as complete.
 */
export async function fetchStatementStudentPage(after?: string): Promise<StatementStudentPage> {
  const page = unwrapPage(
    await backendApi.get<unknown>('/finance/students/list-for-statements', {
      params: { limit: 50, ...(after ? { after } : {}) },
    })
  );
  const { hasMore, nextCursor } = page.meta ?? {};
  if (!Array.isArray(page.data) || typeof hasMore !== 'boolean' || (hasMore && !nextCursor)) {
    throw new Error('Learner list response is incomplete');
  }
  return {
    students: page.data as StatementStudent[],
    nextCursor: hasMore && nextCursor ? nextCursor : null,
  };
}
