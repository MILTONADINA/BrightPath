import { backendApi } from '../backendApi';

// Aligned to the PlatformTransfersService DTO.
export interface TransferRequest {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  from_principal?: { full_name: string; email: string };
  to_principal?: { full_name: string; email: string };
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  reason?: string;
  created_at?: string;
  approved_at?: string;
}

// Names the portal hooks import for the transfer DTO above.
export type PrincipalTransferRequest = TransferRequest;
export type TransferStatus = TransferRequest['status'];

export async function fetchCurrentTransferRequest(
  tenantId?: string,
): Promise<TransferRequest | null> {
  try {
    const { data } = await backendApi.get('/platform/transfer-requests');
    const list: TransferRequest[] = Array.isArray(data)
      ? (data as TransferRequest[])
      : ((data as { data?: TransferRequest[] })?.data ?? []);
    const scoped = tenantId ? list.filter((request) => request.tenant_id === tenantId) : list;
    const open = scoped.find(
      (request) => request.status === 'pending' || request.status === 'approved',
    );
    return open ?? scoped[0] ?? null;
  } catch {
    return null;
  }
}

export async function fetchPendingTransferRequests(): Promise<TransferRequest[]> {
  const { data } = await backendApi.get<TransferRequest[]>('/owner/principal-transfer-requests');
  return data;
}

export async function createTransferRequest(params: {
  schoolId: string;
  currentPrincipalId?: string;
  requestedPrincipalId: string;
  reason?: string;
}): Promise<void> {
  await backendApi.post('/owner/principal-transfer-requests', params);
}

export async function cancelTransferRequest(requestId: string): Promise<void> {
  await backendApi.post(`/organization/transfer-requests/${requestId}/cancel`);
}

export async function decidePrincipalTransfer(
  requestId: string,
  approved: boolean,
  notes?: string,
): Promise<void> {
  await backendApi.post(`/organization/transfer-requests/${requestId}/decide`, {
    approved,
    notes,
  });
}
