import { ApiProperty } from '@nestjs/swagger';

/** Visible evidence class on a security-audit row (feature 78, FR-011). */
export const SECURITY_AUDIT_EVIDENCE_LABELS = [
  'CLIENT_ASSERTED',
  'SERVER_AUTHORITATIVE',
] as const;
export type SecurityAuditEvidenceLabel =
  (typeof SECURITY_AUDIT_EVIDENCE_LABELS)[number];

/**
 * Swagger shape for one `GET /security/audit-logs` row. Client telemetry is
 * labelled CLIENT_ASSERTED and is never presented as authoritative evidence.
 */
export class SecurityAuditLogRowDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: SECURITY_AUDIT_EVIDENCE_LABELS })
  assertion_class!: SecurityAuditEvidenceLabel;

  @ApiProperty({ enum: SECURITY_AUDIT_EVIDENCE_LABELS })
  evidence_label!: SecurityAuditEvidenceLabel;

  @ApiProperty({
    description:
      'True when the row is client-asserted telemetry, not an authoritative audit fact.',
  })
  client_asserted!: boolean;
}

/** Page envelope. Interactive reads stay at 100 rows or fewer (FR-012). */
export class SecurityAuditLogPageDto {
  @ApiProperty({ type: [SecurityAuditLogRowDto] })
  data!: SecurityAuditLogRowDto[];
}
