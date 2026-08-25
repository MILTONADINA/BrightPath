import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';
import { unwrapPage, type PageMeta } from '../pagination';
import type { CommunicationWithDetails } from '@/types/communication';

export interface CommunicationManagementPage {
  data: CommunicationWithDetails[];
  meta: Required<Pick<PageMeta, 'hasMore' | 'nextCursor' | 'total' | 'limit'>>;
}

export async function fetchCommunicationManagementPage(
  limit: number,
  after?: string
): Promise<CommunicationManagementPage> {
  const page = unwrapPage(
    await backendApi.get<CommunicationWithDetails[]>('/communications/pages', {
      params: { limit, ...(after ? { after } : {}) },
    })
  );
  if (
    typeof page.meta?.hasMore !== 'boolean' ||
    typeof page.meta.total !== 'number' ||
    typeof page.meta.limit !== 'number'
  ) {
    throw new Error('Communication list omitted authoritative pagination metadata');
  }
  return {
    data: page.data,
    meta: {
      hasMore: page.meta.hasMore,
      nextCursor: page.meta.nextCursor ?? null,
      total: page.meta.total,
      limit: page.meta.limit,
    },
  };
}

export function fetchAllCommunicationTemplates<T>(pageSize = 100): Promise<T[]> {
  return fetchAllRows<T>((after) =>
    backendApi.get<T[]>('/communication/templates', {
      params: { limit: pageSize, ...(after ? { after } : {}) },
    })
  );
}

export function fetchAllPendingMessageApprovals<T>(pageSize = 100): Promise<T[]> {
  return fetchAllRows<T>((after) =>
    backendApi.get<T[]>('/communication/approvals', {
      params: {
        status: 'pending',
        limit: pageSize,
        ...(after ? { after } : {}),
      },
    })
  );
}
