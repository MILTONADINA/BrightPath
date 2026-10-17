import { backendApi } from '../backendApi';
import { fetchAllNumberedRows } from '../pagination';

/** Existing library views derive totals from complete, bounded collections. */
export function fetchLibraryRows<T>(path: string, params: Record<string, unknown> = {}, client = backendApi): Promise<T[]> {
  return fetchAllNumberedRows<T>(
    (page) => client.get<T[]>(path, { params: { ...params, page, limit: 100 } }),
    {
      resource: 'Library records',
      maxRows: path === '/library/books' ? 20_000 : 25_000,
    },
  );
}
