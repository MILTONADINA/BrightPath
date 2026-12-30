import { ApiProperty } from '@nestjs/swagger';
import { RIGHTS_STORES } from '../rights-case-policy.helper';
import { PrivacyRightsCaseViewDto } from './privacy-rights-decision.dto';

/**
 * Response shapes of the processing-restriction, rights-case list and
 * fulfilment routes (INV-CONTRACT-023). Each class mirrors the exact object
 * its service returns (the select or mapper is named on each class); the
 * per-controller `*.response-shape.spec.ts` proves the property sets match.
 */

const WORK_ITEM_STATES = ['PENDING', 'DONE', 'FAILED', 'EXCEPTED'];

/** `meta` of `toIdCursorPage` (common/id-cursor-page.helper.ts). */
export class PrivacyIdCursorPageMetaView {
  @ApiProperty({ type: 'integer' }) total!: number;
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: Boolean }) hasMore!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

/** One stored entry of `processing_restrictions.exceptions` (as applied). */
export class PrivacyRestrictionExceptionView {
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: String }) ref!: string;
  @ApiProperty({ type: String }) operation!: string;
}

/** `VIEW` select of processing-restriction.service.ts. */
export class PrivacyRestrictionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  organization_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  case_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid' }) subject_ref!: string;
  @ApiProperty({ type: String }) purpose!: string;
  @ApiProperty({ type: [String] }) data_classes!: string[];
  @ApiProperty({ type: [PrivacyRestrictionExceptionView] })
  exceptions!: PrivacyRestrictionExceptionView[];
  @ApiProperty({ type: String, format: 'date-time' }) effective_from!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lifted_at!: string | null;
  @ApiProperty({ type: String, nullable: true }) lift_reason!: string | null;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `ProcessingRestrictionService.list` (`toIdCursorPage`). */
export class PrivacyRestrictionPageView {
  @ApiProperty({ type: [PrivacyRestrictionView] })
  data!: PrivacyRestrictionView[];
  @ApiProperty({ type: PrivacyIdCursorPageMetaView })
  meta!: PrivacyIdCursorPageMetaView;
}

/** `RightsCaseIntakeService.list` (`toIdCursorPage` of RIGHTS_CASE_VIEW_SELECT). */
export class PrivacyRightsCasePageView {
  @ApiProperty({ type: [PrivacyRightsCaseViewDto] })
  data!: PrivacyRightsCaseViewDto[];
  @ApiProperty({ type: PrivacyIdCursorPageMetaView })
  meta!: PrivacyIdCursorPageMetaView;
}

/** `RightsCaseFulfilmentService.recordAttempt`. */
export class PrivacyWorkItemAttemptView {
  @ApiProperty({ type: String, enum: [...RIGHTS_STORES] }) store!: string;
  @ApiProperty({ type: String, enum: WORK_ITEM_STATES }) state!: string;
  @ApiProperty({ type: 'integer' }) retries!: number;
  @ApiProperty({
    type: Boolean,
    description: 'False when the attempt id was already recorded (replay)',
  })
  changed!: boolean;
}

/** One copy of the closure receipt (`closeRightsCase`). */
export class PrivacyClosureCopyView {
  @ApiProperty({ type: String }) store!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: String, nullable: true })
  lawful_exception_ref!: string | null;
}

/** `closeRightsCase` (rights-case-closure-helper.ts). */
export class PrivacyRightsCaseClosureView {
  @ApiProperty({ type: String, format: 'uuid' }) case_id!: string;
  @ApiProperty({ type: String, enum: ['CLOSED'] }) status!: 'CLOSED';
  @ApiProperty({ type: String, format: 'date-time' }) closed_at!: string;
  @ApiProperty({ type: [PrivacyClosureCopyView] })
  copies!: PrivacyClosureCopyView[];
}

/** One stored entry of `correction_links.propagation` (as appended). */
export class PrivacyCorrectionPropagationView {
  @ApiProperty({ type: String }) target!: string;
  @ApiProperty({ type: String }) state!: string;
}

/** `CORRECTION_LINK_VIEW` select (rights-case-correction-helper.ts). */
export class PrivacyCorrectionLinkView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) fact_domain!: string;
  @ApiProperty({ type: String }) superseded_fact_ref!: string;
  @ApiProperty({ type: String }) new_fact_ref!: string;
  @ApiProperty({ type: [PrivacyCorrectionPropagationView] })
  propagation!: PrivacyCorrectionPropagationView[];
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}
