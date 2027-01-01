/**
 * Feature 27 FR-012 (J166): the platform operator's offline boundary rows. Thin
 * client over backend/src/offline/offline-boundary-admin.controller.ts.
 */
import { backendApi } from './backendApi';

export const BOUNDARY_SURFACES = ['marketing', 'portal', 'pwa', 'native'] as const;

const PATH = '/platform/offline-boundaries';

export interface OfflineBoundaryRow {
  id: string;
  profile_id: string;
  surface: string;
  journey_id: string;
  catalogue_operation_id: string;
  custody_class: string;
  retention_rule: string;
  purge_rule: string;
  effective_from: string;
  effective_to: string | null;
}

export type OfflineBoundaryBody = Omit<OfflineBoundaryRow, 'id' | 'effective_to'> & {
  effective_to?: string;
};

export interface OfflineBoundaryPage {
  items: OfflineBoundaryRow[];
  next_cursor: string | null;
}

export async function fetchBoundaryPage(cursor: string | null): Promise<OfflineBoundaryPage> {
  const params: Record<string, string | number> = { limit: 100, ...(cursor ? { cursor } : {}) };
  const body: OfflineBoundaryPage = (await backendApi.get<OfflineBoundaryPage>(PATH, { params })).data;
  if (!Array.isArray(body?.items)) throw new Error('Unreadable offline boundary page');
  return body;
}

export async function createBoundary(body: OfflineBoundaryBody): Promise<void> {
  await backendApi.post(PATH, body);
}

export async function endBoundary(id: string, effectiveTo: string): Promise<void> {
  await backendApi.post(`${PATH}/${encodeURIComponent(id)}/end`, { effective_to: effectiveTo });
}
