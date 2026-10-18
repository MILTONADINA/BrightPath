import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';
import type { SecurityAuditEvent } from './mfa-and-devices';

export type SecurityAuditEventFilters = {
  resolved?: boolean;
  severity?: SecurityAuditEvent['severity'];
};

export interface SecurityAuditEventPage {
  data: SecurityAuditEvent[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
}

export const SECURITY_AUDIT_QUEUE_MAX_ROWS = 5_000;

export async function fetchSecurityAuditEventPage(
  limit = 100,
  filters: SecurityAuditEventFilters & { after?: string } = {}
): Promise<SecurityAuditEventPage> {
  const { data } = await backendApi.get<SecurityAuditEventPage>('/security/audit-logs', {
    params: {
      limit,
      ...(filters.resolved === undefined ? {} : { resolved: filters.resolved }),
      ...(filters.severity ? { severity: filters.severity } : {}),
      ...(filters.after ? { after: filters.after } : {}),
    },
  });
  if (
    !Array.isArray(data?.data) ||
    !data.meta ||
    !Number.isInteger(data.meta.total) ||
    !Number.isInteger(data.meta.limit) ||
    typeof data.meta.hasMore !== 'boolean' ||
    (data.meta.hasMore && !data.meta.nextCursor)
  ) {
    throw new Error('Security audit event page omitted authoritative pagination metadata');
  }
  return data;
}

export function fetchAllSecurityAuditEvents(
  filters: SecurityAuditEventFilters = {}
): Promise<SecurityAuditEvent[]> {
  return fetchAllRows<SecurityAuditEvent>(
    async (after) => {
      const page = await fetchSecurityAuditEventPage(100, { ...filters, after });
      return { data: page.data, meta: page.meta };
    },
    {
      maxRows: SECURITY_AUDIT_QUEUE_MAX_ROWS,
      resource: 'Security audit event queue',
    }
  );
}
