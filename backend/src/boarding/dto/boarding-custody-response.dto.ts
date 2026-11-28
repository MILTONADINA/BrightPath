import { ApiProperty } from '@nestjs/swagger';
import { LeaveRequestResponseDto } from './boarding-leave-response.dto';
import { BoardingPlacementListMetaDto } from './placement-list.dto';

/**
 * Response shapes of the boarding leave, departure, handover and return routes
 * (INV-CONTRACT-023). Each class mirrors the exact object its helper returns
 * (the helper is named on each class): a whole Prisma row where the helper
 * returns one, so every column of the model in `backend/prisma/schema.prisma`
 * is listed. Timestamptz columns are sent as ISO date-times; nullable columns
 * are nullable. The per-controller `*.response-shape.spec.ts` proves it.
 */

/** `profiles: { select: { full_name } }` of STUDENT_IDENTITY_SELECT. */
export class BoardingStudentProfileNameView {
  @ApiProperty({ type: String, nullable: true }) full_name!: string | null;
}

/** STUDENT_IDENTITY_SELECT (institution/services/student-identity-select.ts). */
export class BoardingStudentIdentityView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) first_name!: string;
  @ApiProperty({ type: String }) last_name!: string;
  @ApiProperty({ type: String }) admission_number!: string;
  @ApiProperty({ type: BoardingStudentProfileNameView, nullable: true })
  profiles!: BoardingStudentProfileNameView | null;
}

/** One `listExeatRequests` row: the exeat_requests row with its learner identity. */
export class BoardingLeaveRequestListItemView extends LeaveRequestResponseDto {
  @ApiProperty({ type: BoardingStudentIdentityView })
  students!: BoardingStudentIdentityView;
}

/** `listExeatRequests` (boarding-operational-list.helper.ts): `boardingPage`. */
export class BoardingLeaveRequestPageView {
  @ApiProperty({ type: Boolean }) success!: boolean;
  @ApiProperty({ type: [BoardingLeaveRequestListItemView] })
  data!: BoardingLeaveRequestListItemView[];
  @ApiProperty({ type: BoardingPlacementListMetaDto })
  meta!: BoardingPlacementListMetaDto;
}

/** The boarding_departures row `recordDeparture` writes or replays. */
export class BoardingDepartureView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) exeat_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) departed_at!: string;
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String }) recipient_name!: string;
  @ApiProperty({ type: String }) recipient_relationship!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** The boarding_handovers row `recordHandover` writes or replays. */
export class BoardingHandoverView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) exeat_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  recipient_authorization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) handed_over_at!: string;
  @ApiProperty({ type: String }) evidence_ref!: string;
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** The boarding_recipient_authorizations row `createRecipientAuthorization` writes or replays. */
export class BoardingRecipientAuthorizationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String }) recipient_name!: string;
  @ApiProperty({ type: String }) recipient_relationship!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  recipient_user_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({ type: String, format: 'uuid' }) authorized_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) authorized_at!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  disputed_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  disputed_at!: string | null;
}

/** The boarding_handover_disputes row `disputeRecipientAuthorization` opens or replays. */
export class BoardingHandoverDisputeView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  recipient_authorization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String, format: 'uuid' }) opened_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) opened_at!: string;
}

/** The boarding_leave_policy_versions row `configureLeavePolicy` writes or replays. */
export class BoardingLeavePolicyVersionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String }) policy_reference!: string;
  @ApiProperty({ type: String, format: 'uuid' }) configured_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** One `listOpenReturnDiscrepancies` row (its explicit `select`). */
export class BoardingReturnDiscrepancyListItemView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) exeat_id!: string;
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: String, format: 'date-time' }) observed_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String }) status!: string;
}

/** The whole boarding_return_discrepancies row `resolveReturnDiscrepancy` reads back. */
export class BoardingReturnDiscrepancyView extends BoardingReturnDiscrepancyListItemView {
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  intent_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, nullable: true })
  resolution_note!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  resolved_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  resolved_at!: string | null;
}
