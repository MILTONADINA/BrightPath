/**
 * The one audit method an authority guard needs. A port in its own file, so a
 * list read that imports the guard does not import the audit service and its
 * offset-paged reads (INV-VERIFY-202).
 */
export interface AuditRecorder {
  record(params: {
    tenantId: string;
    userId?: string;
    action: string;
    resourceType?: string;
    resourceId?: string;
  }): Promise<unknown>;
}
