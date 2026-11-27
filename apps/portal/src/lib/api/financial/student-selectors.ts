import { backendApi } from '../backend-api-client';
import { fetchAllRows } from '../pagination';
import type { StudentBasicInfo } from './types';

/** Load every server-authorized invoice target under the shared 10k ceiling. */
export function fetchStudentsListBasic(): Promise<StudentBasicInfo[]> {
  return fetchAllRows<StudentBasicInfo>(
    (after) =>
      backendApi.get<StudentBasicInfo[]>('/finance/students/list-basic', {
        params: { limit: 100, ...(after ? { after } : {}) },
      }),
    { resource: 'Invoice student selector' },
  );
}
