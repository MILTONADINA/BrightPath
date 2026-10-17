import { backendApi } from './backendApi';
import { fetchAllRows } from './pagination';

export function fetchAllBoardingRows<T>(
  path: string,
  params?: Record<string, unknown>,
): Promise<T[]> {
  return fetchAllRows((after) => {
    const pageParams = after ? { ...params, after } : params;
    return pageParams
      ? backendApi.get<T[]>(path, { params: pageParams })
      : backendApi.get<T[]>(path);
  });
}
