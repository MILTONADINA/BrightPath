import { Prisma } from '@prisma/client';

type AuditClient = Pick<Prisma.TransactionClient, '$executeRaw' | '$queryRaw'>;

export type DocumentAccessAction =
  'viewed' | 'downloaded' | 'shared' | 'deleted';

export interface DocumentAccessLogDto {
  id: string;
  document_id: string;
  user_id: string;
  action: DocumentAccessAction;
  ip_address: string | null;
  created_at: string;
}

interface AccessLogRow extends Omit<DocumentAccessLogDto, 'created_at'> {
  created_at: Date;
}

/** Persist one tenant-scoped audit event; callers intentionally propagate loss. */
export async function recordDocumentAccess(
  client: AuditClient,
  tenantId: string,
  documentId: string,
  userId: string,
  action: DocumentAccessAction,
): Promise<void> {
  await client.$executeRaw(Prisma.sql`
    INSERT INTO public.document_access_logs
      (tenant_id, document_id, user_id, action, created_at)
    VALUES (${tenantId}::uuid, ${documentId}::uuid, ${userId}::uuid, ${action}, NOW())
  `);
}

/** Read the real audit ledger rather than manufacturing an empty success. */
export async function listDocumentAccess(
  client: AuditClient,
  tenantId: string,
  documentId: string,
): Promise<DocumentAccessLogDto[]> {
  const rows = await client.$queryRaw<AccessLogRow[]>(Prisma.sql`
    SELECT id, document_id, user_id, action,
           host(ip_address) AS ip_address, created_at
    FROM public.document_access_logs
    WHERE tenant_id = ${tenantId}::uuid
      AND document_id = ${documentId}::uuid
    ORDER BY created_at DESC, id DESC
  `);
  return rows.map((row) => ({
    ...row,
    created_at: row.created_at.toISOString(),
  }));
}
