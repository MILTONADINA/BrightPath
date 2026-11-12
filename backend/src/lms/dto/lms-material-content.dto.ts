import { ApiProperty } from '@nestjs/swagger';

/**
 * Re-authorized material content (GET /lms/materials/:id/content). Carries no
 * persisted public URL and no protected partition.
 */
export class LmsMaterialContentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ nullable: true, type: String }) description!: string | null;
  @ApiProperty({ nullable: true, type: String }) category!: string | null;
  @ApiProperty() material_type!: string;
  @ApiProperty() publication_state!: string;
  @ApiProperty({ enum: ['summary', 'content'] }) projection!: string;
  @ApiProperty({ nullable: true, type: String }) external_url!: string | null;
  @ApiProperty({ enum: ['available', 'unavailable', 'none'] })
  external_resource_state!: string;
  @ApiProperty({ nullable: true, type: String })
  alternative_url!: string | null;
}
