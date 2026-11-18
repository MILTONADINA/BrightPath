import { ApiProperty } from '@nestjs/swagger';
import {
  INCIDENT_STATES,
  TRACKED_ITEMS,
} from '../../common/graph-security-operations-incidents-policy-helper';

/**
 * Feature 81 handler view (US-81.6 / FR-012): lifecycle facts only, never
 * school content. `deadlineBasis` is `UNDECIDED` or `<policyId>@<version>`.
 */
export class PrivacyIncidentViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: [...INCIDENT_STATES] }) state!: string;
  @ApiProperty({ enum: ['SUSPECTED', 'CONFIRMED'] })
  suspectedOrConfirmed!: string;
  @ApiProperty() scopeUncertain!: boolean;
  @ApiProperty() deadlineBasis!: string;
  @ApiProperty({ enum: ['UNDECIDED', 'OPEN', 'APPROACHING', 'MISSED'] })
  deadlineState!: string;
  @ApiProperty({ enum: [...TRACKED_ITEMS], isArray: true })
  unresolvedItems!: string[];
  @ApiProperty() open!: boolean;
  @ApiProperty({ enum: ['COMPETENT_AUTHORITY'] }) routeTo!: string;
}

export class PrivacyIncidentPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

/** GET /platform/incidents: incidents with a live view grant (keyset). */
export class PrivacyIncidentPageDto {
  @ApiProperty({ type: [PrivacyIncidentViewDto] })
  data!: PrivacyIncidentViewDto[];
  @ApiProperty({ type: PrivacyIncidentPageMetaDto })
  meta!: PrivacyIncidentPageMetaDto;
}

/** POST /platform/incidents: the reported incident (or the replayed original). */
export class PrivacyIncidentReportReceiptDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: [...INCIDENT_STATES] }) state!: string;
}

/** POST /platform/incidents/:id/grants: the issued (or replayed) grant. */
export class PrivacyIncidentGrantIssuedDto {
  @ApiProperty({ format: 'uuid' }) grantId!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expiresAt!: string;
}
