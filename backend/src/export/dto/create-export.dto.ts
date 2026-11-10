import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsObject, IsOptional, IsUUID } from 'class-validator';
import {
  EXPORT_PURPOSES,
  type ExportPurpose,
} from '../../common/graph-api-cohort-export-policy-helper';

export class CreateExportDto {
  @ApiProperty({ format: 'uuid', description: 'ADR-006 leaf school scope' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: [...EXPORT_PURPOSES] })
  @IsIn([...EXPORT_PURPOSES])
  purpose!: ExportPurpose;

  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent key; a replay with the same intent returns the same job',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    required: false,
    type: Object,
    description: 'Canonical filter set bound to the job',
  })
  @IsOptional()
  @IsObject()
  filters?: Record<string, unknown>;
}
