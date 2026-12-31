/**
 * Feature 27: typed client of the platform offline version routes.
 *
 * OpenAPI regeneration is PENDING: backend/openapi.json does not yet carry
 * these operations, so the wire shapes below mirror the backend DTO and
 * service by hand. Replace them with the generated types at the join.
 */
import { backendApi } from "@/lib/api/backendApi";

const BASE = "/platform/offline-boundaries";

export interface OfflineOperationOption {
  catalogue_operation_id: string;
  label: string;
  surface: string;
  retention_rule: string;
  purge_rule: string;
}

export interface OfflineVersion {
  id: string;
  catalogue_operation_id: string;
  surface: string;
  effective_from: string;
  effective_to: string | null;
  state: "PUBLISHED" | "WITHDRAWN";
}

export interface OfflineVersionPage {
  items: OfflineVersion[];
  next_cursor: string | null;
}

export async function listOfflineOperations(): Promise<OfflineOperationOption[]> {
  const { data } = await backendApi.get<{ operations: OfflineOperationOption[] }>(`${BASE}/options`);
  return data.operations;
}

export async function listOfflineVersions(cursor?: string): Promise<OfflineVersionPage> {
  const { data } = await backendApi.get<OfflineVersionPage>(BASE, { params: cursor ? { cursor } : {} });
  return data;
}

export async function publishOfflineVersion(operationId: string): Promise<void> {
  await backendApi.post(BASE, { catalogue_operation_id: operationId });
}

export async function withdrawOfflineVersion(id: string): Promise<void> {
  await backendApi.post(`${BASE}/${encodeURIComponent(id)}/withdrawal`);
}

/** The words of a failed read: a failure is never shown as an empty list. */
export function loadFailureText(error: unknown): string {
  const response = (error as { response?: { status?: number; data?: { error?: { code?: string }; code?: string } } })
    .response;
  const code = response?.data?.error?.code ?? response?.data?.code;
  if (code === "RELEASE.OPERATION.DISABLED" || code === "RELEASE_AUTHORITY_UNAVAILABLE") {
    return "This is not available in your school's release.";
  }
  if (response?.status === 401 || response?.status === 403) return "You do not have access to this page.";
  return "Could not load. Try again.";
}
