import { ApiProperty } from '@nestjs/swagger';

export class CatalogueStagedDto {
  @ApiProperty({ enum: ['draft'] }) state!: string;
  @ApiProperty() sourceRef!: string;
  @ApiProperty() sourceVersion!: number;
}

export class CatalogueDecisionViewDto {
  @ApiProperty() decision_version!: number;
  @ApiProperty({ enum: ['reviewed', 'revoked'] }) decision!: string;
  @ApiProperty({ format: 'uuid' }) actor_id!: string;
  @ApiProperty() review_ref!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ type: String, format: 'date-time' }) decided_at!: Date;
}

export class CatalogueSourceViewDto {
  @ApiProperty() sourceRef!: string;
  @ApiProperty() sourceVersion!: number;
  @ApiProperty() publicationVersion!: number;
  @ApiProperty({ format: 'uuid' }) authorId!: string;
  @ApiProperty() provenanceRef!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'date-time' }) effectiveFrom!: string;
  @ApiProperty({ format: 'date-time' }) effectiveTo!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedesId!: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true })
  projection!: object;
  @ApiProperty({ type: () => CatalogueDecisionViewDto, nullable: true })
  decision!: CatalogueDecisionViewDto | null;
}

export class CatalogueReceiptDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() family!: string;
  @ApiProperty() catalogue_key!: string;
  @ApiProperty() publication_version!: number;
  @ApiProperty() source_ref!: string;
  @ApiProperty() source_version!: number;
  @ApiProperty() target_ref!: string;
}
