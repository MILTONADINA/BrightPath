import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { IsIn, IsOptional, Matches } from 'class-validator';
import { CreateDepartmentDto } from './department.dto';
import { CreateFacultyDto } from './faculty.dto';
import { UniversityPageQueryDto } from './university-page.dto';

// FR-025-AC13: this duty cannot appoint people, move units or bypass end checks.
export class NewFacultyDto extends PickType(CreateFacultyDto, [
  'organization_id',
  'faculty_name',
  'faculty_code',
]) {
  @Matches(/\S/)
  declare faculty_name: string;
}

export class RenameFacultyDto extends PickType(NewFacultyDto, [
  'faculty_name',
]) {}

export class NewDepartmentDto extends PickType(CreateDepartmentDto, [
  'faculty_id',
  'name',
  'code',
]) {
  @Matches(/\S/)
  declare name: string;
}

export class RenameDepartmentDto extends PickType(NewDepartmentDto, ['name']) {}

export class FacultyPickerQueryDto extends UniversityPageQueryDto {
  @ApiPropertyOptional({ enum: ['schools', 'faculties'] })
  @IsOptional()
  @IsIn(['schools', 'faculties'])
  kind?: 'schools' | 'faculties';
}

class StructureOptionDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiPropertyOptional() code?: string;
  @ApiPropertyOptional() organization_id?: string;
  @ApiPropertyOptional() faculty_id?: string;
  @ApiPropertyOptional() is_active?: boolean;
  @ApiPropertyOptional({ type: Object, nullable: true })
  faculty?: { name: string } | null;
}

class StructurePageInfoDto {
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
  @ApiProperty() total!: number;
}

export class StructureOptionsPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [StructureOptionDto], maxItems: 100 })
  items!: StructureOptionDto[];
  @ApiProperty() pageInfo!: StructurePageInfoDto;
}
