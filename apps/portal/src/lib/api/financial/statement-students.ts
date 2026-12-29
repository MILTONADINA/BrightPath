import { backendApi } from '../backend-api-client';
import { fetchAllRows } from '../pagination';

export interface StatementStudent {
  id: string;
  admission_number: string;
  profiles: { full_name: string; email: string; school_id: string };
}

/** Load every student available to the account-statement selector. */
export function fetchStudentsForStatements(
  schoolId?: string,
): Promise<StatementStudent[]> {
  return fetchAllRows<StatementStudent>((after) =>
    backendApi.get<StatementStudent[]>('/finance/students/list-for-statements', {
      params: { ...(schoolId ? { school_id: schoolId } : {}), limit: 100, ...(after ? { after } : {}) },
    })
  );
}
