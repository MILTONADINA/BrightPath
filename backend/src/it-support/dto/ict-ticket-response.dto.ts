import { ApiProperty } from '@nestjs/swagger';
import {
  ICT_RESOLUTION_EVIDENCE_CLASSES,
  ICT_TICKET_CATEGORIES,
  ICT_TICKET_ESCALATION_CLASSES,
  ICT_TICKET_PRIORITIES,
  ICT_TICKET_STATUSES,
  type IctResolutionEvidenceClass,
  type IctTicketCategory,
  type IctTicketEscalationClass,
  type IctTicketPriority,
  type IctTicketStatus,
} from './ict-ticket-vocabulary';

/**
 * Minimized ticket projection (FR-009, SC-005). Schema-level allowlist: no
 * tenant id, no raw diagnostics, no credential, token or session handle. The
 * text fields are the already-screened, persisted values.
 */
export class IctSupportTicketDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid', description: 'Leaf school (ADR-006)' })
  organization_id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty({ enum: ICT_TICKET_CATEGORIES, enumName: 'IctTicketCategory' })
  category!: IctTicketCategory;
  @ApiProperty({ enum: ICT_TICKET_PRIORITIES, enumName: 'IctTicketPriority' })
  priority!: IctTicketPriority;
  @ApiProperty({ enum: ICT_TICKET_STATUSES, enumName: 'IctTicketStatus' })
  status!: IctTicketStatus;
  @ApiProperty({ format: 'uuid' }) requested_by!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  assigned_to!: string | null;
  @ApiProperty({ type: String, nullable: true }) resolution_note!:
    string | null;
  @ApiProperty({
    enum: ICT_RESOLUTION_EVIDENCE_CLASSES,
    enumName: 'IctResolutionEvidenceClass',
    nullable: true,
  })
  resolution_evidence_class!: IctResolutionEvidenceClass | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Human wording of the evidence class',
  })
  resolution_outcome!: string | null;
  @ApiProperty({
    enum: ICT_TICKET_ESCALATION_CLASSES,
    enumName: 'IctTicketEscalationClass',
    description:
      'Incident-only classification. A non-NONE value never routes to recovery, impersonation or production access.',
  })
  escalation_class!: IctTicketEscalationClass;
  @ApiProperty({ type: 'integer', minimum: 1 }) version!: number;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  resolved_at!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
}

export class IctSupportCursorMetaDto {
  @ApiProperty({ type: 'integer' }) total!: number;
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
  @ApiProperty({
    description:
      'Declared completeness: true when this page plus the cursor chain covers the full scoped set',
  })
  complete!: boolean;
}

export class IctSupportTicketPageDto {
  @ApiProperty({ type: [IctSupportTicketDto] }) data!: IctSupportTicketDto[];
  @ApiProperty({ type: IctSupportCursorMetaDto })
  meta!: IctSupportCursorMetaDto;
}

/** Informational notice: `ICT.CONTENT.REDACTED`, returned with 201/200. */
export class IctSupportContentNoticeDto {
  @ApiProperty({ enum: ['ICT.CONTENT.REDACTED'] })
  code!: 'ICT.CONTENT.REDACTED';
  @ApiProperty({
    type: [String],
    description:
      'Classes of content removed (e.g. password, bearer_token, jwt, recovery_link). Never the removed value.',
  })
  removed!: string[];
  @ApiProperty() message!: string;
}

export class IctSupportTicketMutationDto {
  @ApiProperty({ type: IctSupportTicketDto }) ticket!: IctSupportTicketDto;
  @ApiProperty({ type: [IctSupportContentNoticeDto] })
  notices!: IctSupportContentNoticeDto[];
  @ApiProperty({
    description:
      'True when this response replays the first outcome of the same intent',
  })
  replayed!: boolean;
}

export class IctSupportStatsDto {
  @ApiProperty({ type: 'integer' }) openTickets!: number;
  @ApiProperty({ type: 'integer' }) resolvedToday!: number;
  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'Null when the caller holds no inventory read grant',
  })
  activeDevices!: number | null;
  @ApiProperty({ type: 'integer' }) criticalIssues!: number;
}

/** The caller's ICT capabilities (presentation only; the server enforces). */
export class IctSupportCapabilitiesDto {
  @ApiProperty({
    type: [String],
    description:
      'ICT operation capabilities the verified principal holds for at least one school. Empty while OWNER-GRANT-001 is undecided.',
  })
  capabilities!: string[];
}
