import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ArrayMaxSize,
} from 'class-validator';

export enum WorkflowTriggerType {
  EVENT = 'event',
  SCHEDULE = 'schedule',
  MANUAL = 'manual',
}

/** Body for POST /communication/workflows — create an automation workflow. */
export class CreateAutomationWorkflowDto {
  @ApiProperty({ description: 'Human-readable workflow name' })
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ description: 'Optional description' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ enum: WorkflowTriggerType })
  @IsEnum(WorkflowTriggerType)
  trigger_type!: WorkflowTriggerType;

  @ApiPropertyOptional({ description: 'Trigger configuration object' })
  @IsOptional()
  @IsObject()
  trigger_config?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Ordered list of workflow actions',
    maxItems: 50,
  })
  @IsOptional()
  @ArrayMaxSize(100)
  @IsArray()
  @ArrayMaxSize(50)
  actions?: Array<{ type: string; config: Record<string, unknown> }>;

  @ApiPropertyOptional({ description: 'Whether the workflow starts enabled' })
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}

/** Body for PATCH /communication/workflows/:workflowId — partial update. */
export class UpdateAutomationWorkflowDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ enum: WorkflowTriggerType })
  @IsOptional()
  @IsEnum(WorkflowTriggerType)
  trigger_type?: WorkflowTriggerType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  trigger_config?: Record<string, unknown>;

  @ApiPropertyOptional({ maxItems: 50 })
  @IsOptional()
  @ArrayMaxSize(100)
  @IsArray()
  @ArrayMaxSize(50)
  actions?: Array<{ type: string; config: Record<string, unknown> }>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}

/** Body for POST /communication/workflows/:workflowId/toggle. */
export class ToggleAutomationWorkflowDto {
  @ApiProperty({ description: 'New enabled state for the workflow' })
  @IsBoolean()
  enabled!: boolean;
}
