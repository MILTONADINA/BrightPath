/** Feature 93 PLC-2, PLC-3: the operator's global plan catalogue. */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/api/backendApi';

export type PlanCatalogueKind = 'features' | 'parameters' | 'addons' | 'pricing-rules';

export interface PlanCatalogueEntry {
  id: string;
  is_active: boolean;
  key?: string;
  name?: string;
  price?: string | null;
  rule_type?: string;
}

export interface PlanCataloguePage {
  items: PlanCatalogueEntry[];
  next_after: string | null;
}

const CREATE = {
  features: API_OPERATIONS.PlanCatalogueController_feature,
  parameters: API_OPERATIONS.PlanCatalogueController_parameter,
  addons: API_OPERATIONS.PlanCatalogueController_addon,
  'pricing-rules': API_OPERATIONS.PlanCatalogueController_pricingRule,
};

/** A generated operation's path, relative to the client's /api/v1 base. */
const at = (operation: { path: string }, params: Record<string, string> = {}): string =>
  operation.path
    .replace(/^\/api\/v1/, '')
    .replace(/\{(\w+)\}/g, (_match, name: string) => encodeURIComponent(params[name]));

export async function listPlanCatalogue(kind: PlanCatalogueKind, after?: string): Promise<PlanCataloguePage> {
  const response = await backendApi.get<PlanCataloguePage>(
    at(API_OPERATIONS.PlanCatalogueStateController_list, { kind }),
    { params: { limit: 25, ...(after ? { after } : {}) } },
  );
  return response.data;
}

export async function createPlanCatalogueEntry(kind: PlanCatalogueKind, body: object): Promise<void> {
  await backendApi.post(at(CREATE[kind]), body);
}

export async function setPlanCatalogueEntryActive(
  kind: PlanCatalogueKind, id: string, active: boolean,
): Promise<void> {
  const operation = active
    ? API_OPERATIONS.PlanCatalogueStateController_activate
    : API_OPERATIONS.PlanCatalogueStateController_retire;
  await backendApi.post(at(operation, { kind, id }));
}

/** The server's stable code, or null when no coded answer arrived. */
export function planCatalogueErrorCode(error: unknown): string | null {
  const data = (error as { response?: { data?: { error?: { code?: unknown } } } } | null)?.response?.data;
  return typeof data?.error?.code === 'string' ? data.error.code : null;
}

/** No answer, or a transient one: the request may or may not have been recorded. */
export function planCatalogueUncertain(error: unknown): boolean {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return status === undefined || status === 408 || status === 429 || status >= 500;
}
