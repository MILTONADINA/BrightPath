import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-002 / FR-013 list responses: the stored policy-version and
 * approval-declaration rows as the service returns them. Timestamps and
 * @db.Date columns serialise as ISO-8601 date-time strings.
 */
export class AssetPolicyListMetaDto {
  @ApiProperty({ example: 25 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Pass as afterVersion for the next page; null on the last page',
  })
  nextAfterVersion!: number | null;
}

export class AssetPolicyVersionRecordDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) category_id!: string;
  @ApiProperty() class_code!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty() measure_unit!: string;
  @ApiProperty({ example: 'KES' }) valuation_currency!: string;
  @ApiProperty() maintenance_rule!: string;
  @ApiProperty() data_class!: string;
  @ApiProperty() accounting_policy_ref!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  accounting_policy_version_id!: string | null;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Calendar date (UTC midnight)',
  })
  effective_from!: Date;
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Calendar date (UTC midnight); null when open-ended',
  })
  effective_to!: Date | null;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() intent_digest!: string;
  @ApiProperty({ format: 'uuid' }) published_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class AssetPolicyVersionListDto {
  @ApiProperty({ type: [AssetPolicyVersionRecordDto] })
  data!: AssetPolicyVersionRecordDto[];
  @ApiProperty({ type: AssetPolicyListMetaDto }) meta!: AssetPolicyListMetaDto;
}

export class AssetApprovalDeclarationRecordDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() class_code!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ type: [String] }) approver_actors!: string[];
  @ApiProperty({ type: [String] }) statuses!: string[];
  @ApiProperty() separation_of_duties!: boolean;
  @ApiProperty() offline_semantics!: string;
  @ApiProperty() safety_semantics!: string;
  @ApiProperty() accounting_semantics!: string;
  @ApiProperty() recipe_digest!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() intent_digest!: string;
  @ApiProperty({ format: 'uuid' }) declared_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class AssetApprovalDeclarationListDto {
  @ApiProperty({ type: [AssetApprovalDeclarationRecordDto] })
  data!: AssetApprovalDeclarationRecordDto[];
  @ApiProperty({ type: AssetPolicyListMetaDto }) meta!: AssetPolicyListMetaDto;
}
