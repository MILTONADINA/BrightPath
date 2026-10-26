import { backendApi } from '../backendApi';
import { fetchAllNumberedRows } from '../pagination';

export const SHARED_RESOURCES_AVAILABLE = true;

export interface SharedResource {
  id: string;
  tenant_id: string;
  school_id: string | null;
  organization_id?: string | null;
  resource_type: string;
  title: string;
  description: string | null;
  content?: Record<string, unknown> | null;
  file_url?: string | null;
  file_paths: string[];
  tags: string[];
  file_size?: number | null;
  mime_type?: string | null;
  is_published: boolean;
  published_at: string | null;
  download_count: number;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResourcePermission {
  id: string;
  tenant_id: string;
  role_id: string | null;
  user_id: string | null;
  resource_type: string;
  resource_id: string | null;
  permission: 'view' | 'download' | 'edit' | 'admin';
  granted_by: string | null;
  expires_at: string | null;
  created_at: string | null;
  updated_at: string | null;
}

interface RawSharedResource {
  id: string;
  tenant_id: string;
  school_id?: string | null;
  organization_id?: string | null;
  resource_type?: string | null;
  title: string;
  description?: string | null;
  content?: Record<string, unknown> | null;
  is_published?: boolean;
  published_at?: string | null;
  download_count?: number;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

function mapSharedResource(row: RawSharedResource): SharedResource {
  const content = (row.content ?? {}) as Record<string, unknown>;
  const tags = Array.isArray(content.tags) ? (content.tags as string[]) : [];
  const filePaths = Array.isArray(content.file_paths) ? (content.file_paths as string[]) : [];
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    school_id: row.school_id ?? null,
    organization_id: row.organization_id ?? null,
    resource_type: row.resource_type ?? 'course_material',
    title: row.title,
    description: row.description ?? null,
    content,
    file_paths: filePaths,
    tags,
    is_published: row.is_published ?? false,
    published_at: row.published_at ?? null,
    download_count: row.download_count ?? 0,
    created_by: row.created_by ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function fetchSharedResources(resourceType?: string): Promise<SharedResource[]> {
  const rows = await fetchAllNumberedRows<RawSharedResource>(
    (page) =>
      backendApi.get<RawSharedResource[]>('/library/resources', {
        params: { ...(resourceType ? { resource_type: resourceType } : {}), page, limit: 100 },
      }),
    { resource: 'Shared resources', maxRows: 10_000 }
  );
  return rows.map(mapSharedResource);
}

export async function createSharedResource(
  resourceData: {
    organization_id?: string;
    resource_type: string;
    title: string;
    description?: string | null;
    content?: Record<string, unknown> | string;
    file_paths?: string[];
    tags?: string[];
    is_published: boolean;
  },
  _tenantId?: string,
  _userId?: string,
): Promise<SharedResource | null> {
  const content =
    typeof resourceData.content === 'string'
      ? { body: resourceData.content }
      : resourceData.content;
  const { data } = await backendApi.post<RawSharedResource>('/library/resources', {
    resource_type: resourceData.resource_type,
    title: resourceData.title,
    description: resourceData.description ?? undefined,
    content,
    file_paths: resourceData.file_paths,
    tags: resourceData.tags,
    is_published: resourceData.is_published,
    organization_id: resourceData.organization_id || undefined,
  });
  return data ? mapSharedResource(data) : null;
}

export async function publishSharedResource(resourceId: string): Promise<void> {
  await backendApi.post(`/library/resources/${resourceId}/publish`);
}

export async function grantResourcePermission(
  permissionData: {
    resource_id: string;
    access_level: 'view' | 'download' | 'edit' | 'admin';
    expires_at?: string | null;
  },
  _userId?: string,
): Promise<void> {
  await backendApi.post('/library/resources/permissions', permissionData);
}

export async function logResourceUsage(
  resourceId: string,
  _tenantId?: string,
  _userId?: string,
  action?: string,
  metadata?: Record<string, unknown>,
): Promise<void> {
  await backendApi.post(`/library/resources/${resourceId}/usage`, { action, metadata });
}
