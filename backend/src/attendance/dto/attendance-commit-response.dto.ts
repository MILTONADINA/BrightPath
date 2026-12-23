import { ApiProperty } from '@nestjs/swagger';
import { PageMetaDto } from './attendance-configured-session.dto';
import { AttendancePolicyViewDto } from './attendance-policy.dto';

/**
 * Response shapes of the configured-session commit, the mark correction and
 * the policy list (INV-CONTRACT-023). Each class mirrors the exact object its
 * mapper returns (named on each class); the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

/** `toCommitView` (attendance-configured-commit.helper.ts): first write and replay. */
export class AttendanceCommitViewDto {
  @ApiProperty({ type: String, format: 'uuid' }) commit_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) session_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) effect_id!: string;
  @ApiProperty({ type: 'integer' }) base_roster_version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) policy_version_id!: string;
  @ApiProperty({ type: 'integer' }) entry_count!: number;
  @ApiProperty({ type: String, enum: ['committed'] }) status!: 'committed';
  @ApiProperty({ type: String, format: 'date-time' }) committed_at!: string;
}

/** `toCorrectionView` (attendance-correction.helper.ts): first write and replay. */
export class AttendanceCorrectionViewDto {
  @ApiProperty({ type: String, format: 'uuid' }) correction_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) commit_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) learner_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({
    type: 'integer',
    description: '2 for the first correction (the commit mark is version 1)',
  })
  version_no!: number;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String, format: 'uuid' }) policy_version_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) corrected_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) corrected_at!: string;
}

/** `listPolicies` (attendance-policy-read.helper.ts): `pageOf` of policy views. */
export class AttendancePolicyPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) paging_mode!: 'LIVE_KEYSET';
  @ApiProperty({ type: [AttendancePolicyViewDto] })
  data!: AttendancePolicyViewDto[];
  @ApiProperty({ type: PageMetaDto }) meta!: PageMetaDto;
}
