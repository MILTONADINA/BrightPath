import { ApiProperty } from '@nestjs/swagger';
import { SUPPORT_PURPOSE } from '../support-grant.helper';

/** FR-024: wire shape of one support_grants row. */
export class SupportGrantRowResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) grantee_id!: string;
  @ApiProperty({ enum: [SUPPORT_PURPOSE] }) purpose!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  revoked_at!: Date | null;
  @ApiProperty({ format: 'uuid' }) granted_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) granted_at!: Date;
}

/** FR-024: wire shape of one append-only support_plans row. */
export class SupportPlanRowResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() plan_body!: string;
  @ApiProperty({ format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: Date;
}

/** FR-024: the latest plan read under a grant (null fields when none exists). */
export class SupportPlanUnderGrantResponseDto {
  @ApiProperty({ format: 'uuid' }) grant_id!: string;
  @ApiProperty({ type: String, nullable: true }) plan_body!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  recorded_at!: Date | null;
}
