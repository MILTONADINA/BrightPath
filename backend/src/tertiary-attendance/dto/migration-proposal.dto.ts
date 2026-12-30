import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

/**
 * Input of the internal migration review gate (FR-003 / US-85.3). The spec
 * names no public route, so this DTO is validated by the service method, not a
 * controller.
 */
export class TertiaryAttendanceMigrationTableDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(128) name!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  @MaxLength(128, { each: true })
  columns!: string[];

  @ApiProperty({ description: 'Domain aggregate, e.g. course_attendance' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  aggregate!: string;
}

export class TertiaryAttendanceMigrationForeignKeyDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(128) from_table!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(128) to_table!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(32)
  @IsString({ each: true })
  @MaxLength(128, { each: true })
  columns!: string[];
}

export class TertiaryAttendanceMigrationProposalDto {
  @ApiProperty({ type: [TertiaryAttendanceMigrationTableDto] })
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => TertiaryAttendanceMigrationTableDto)
  tables!: TertiaryAttendanceMigrationTableDto[];

  @ApiProperty({ type: [TertiaryAttendanceMigrationForeignKeyDto] })
  @IsArray()
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => TertiaryAttendanceMigrationForeignKeyDto)
  foreign_keys!: TertiaryAttendanceMigrationForeignKeyDto[];

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  existing_aggregates!: string[];

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  reviewed_aggregates!: string[];

  @ApiProperty({
    description: 'BP-BLUEPRINT-0520-001 reconciliation decision accepted',
  })
  @IsBoolean()
  reconciliation_decision_accepted!: boolean;
}
