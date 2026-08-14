import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';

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
