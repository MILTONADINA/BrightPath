/**
 * Fetches one bounded student record page. The shared client unwraps the wire
 * envelope, so `backendApi.get` resolves to the page itself. Continue with
 * `meta.nextCursor` until `meta.hasMore` is false; never walk every cursor just
 * to render a table.
 */

import { backendApi } from '../backendApi';
import type { StudentRecordPage } from './record-page-model';

/** Fetches one page of a student record list. Omit `cursor` for the first page. */
export async function fetchStudentRecordPage<T>(
  path: string,
  cursor?: string,
): Promise<StudentRecordPage<T>> {
  const { data } = cursor
    ? await backendApi.get<StudentRecordPage<T>>(path, { params: { cursor } })
    : await backendApi.get<StudentRecordPage<T>>(path);
  return data;
}
