import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';

export function fetchAllTimetableEntryRows<T>(
  path: string,
  params: Record<string, unknown> = {},
  pageSize = 100,
): Promise<T[]> {
  return fetchAllRows<T>((after) =>
    backendApi.get<T[]>(path, {
      params: {
        ...params,
        limit: pageSize,
        ...(after ? { after } : {}),
      },
    }),
  );
}
