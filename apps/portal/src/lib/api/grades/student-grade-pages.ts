import { backendApi } from '../backendApi';
import { fetchAllRows, unwrapPage } from '../pagination';

export function fetchAllStudentGradeRows<T>(
  studentId: string,
  params: Record<string, unknown> = {},
  pageSize = 100,
): Promise<T[]> {
  return fetchAllRows<T>((after) =>
    backendApi.get<T[]>(`/grades/student/${studentId}`, {
      params: { ...params, limit: pageSize, ...(after ? { after } : {}) },
    }),
  );
}

export async function fetchStudentGradePage<T>(
  studentId: string,
  limit: number,
  params: Record<string, unknown> = {},
): Promise<T[]> {
  const response = await backendApi.get<T[]>(`/grades/student/${studentId}`, {
    params: { ...params, limit },
  });
  return unwrapPage(response).data;
}
