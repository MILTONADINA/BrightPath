import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
  IsObject,
} from 'class-validator';
const kinds = [
  'schools',
  'years',
  'grades',
  'programs',
  'subjects',
  'students',
  'drafts',
  'groups',
  'selections',
];
export class OptionsQuery {
  @ApiProperty({ enum: kinds }) @IsIn(kinds) kind!: string;
  @ApiPropertyOptional()
  @ValidateIf((o: OptionsQuery) => o.organizationId !== undefined)
  @IsUUID()
  organizationId?: string;
  @ApiPropertyOptional()
  @ValidateIf((o: OptionsQuery) => o.studentId !== undefined)
  @IsUUID()
  studentId?: string;
  @ApiPropertyOptional({ maxLength: 64, description: 'Last id of the page' })
  @ValidateIf((o: OptionsQuery) => o.after !== undefined)
  @IsString()
  @MaxLength(64)
  after?: string;
}
export class OptionRef {
  @ApiProperty({ format: 'uuid', description: 'One per filled form' })
  @IsUUID()
  intent_id!: string;
  @ApiProperty() @IsUUID() organizationId!: string;
  @ApiProperty() @IsUUID() id!: string;
}
export class PublishOption extends OptionRef {
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(500) reason!: string;
}
class Pair {
  @ApiProperty() @IsString() @MaxLength(50) subject!: string;
  @ApiProperty() @IsString() @MaxLength(50) other!: string;
}
class WithSubjects extends OptionRef {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  subjects!: string[];
}
export class DraftOption extends WithSubjects {
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(100) name!: string;
  @ApiProperty() @IsUUID() yearId!: string;
  @ApiPropertyOptional()
  @ValidateIf((o: DraftOption) => o.gradeId !== undefined)
  @IsUUID()
  gradeId?: string;
  @ApiPropertyOptional()
  @ValidateIf((o: DraftOption) => o.programId !== undefined)
  @IsUUID()
  programId?: string;
  @ApiProperty() @IsInt() @Min(0) @Max(100) minimum!: number;
  @ApiProperty() @IsInt() @Min(1) @Max(100) maximum!: number;
  @ApiProperty({ type: [Pair] })
  @IsArray()
  @ArrayMaxSize(100)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => Pair)
  exclusions!: Pair[];
  @ApiProperty({ type: [Pair] })
  @IsArray()
  @ArrayMaxSize(100)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => Pair)
  prerequisites!: Pair[];
}
export class SelectOption extends WithSubjects {
  @ApiProperty() @IsUUID() studentId!: string;
  @ApiProperty() @IsUUID() groupId!: string;
}
