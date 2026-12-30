import { backendApi } from '@/lib/api/backendApi';
import type { ActivityPage } from './ActivityRegister';

export const PAGE_SIZE = 25;

export async function fetchActivityPage(page: number, search: string): Promise<ActivityPage> {
  const response = await backendApi.get<ActivityPage>('/activities', {
    params: { page, limit: PAGE_SIZE, search: search || undefined },
  });
  return response.data;
}
