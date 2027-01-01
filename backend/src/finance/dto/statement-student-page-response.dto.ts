import { ApiProperty } from '@nestjs/swagger';
import { LiveKeysetModeDto } from '../../common/dto/keyset-list-mode.dto';

export class StatementStudentProfileResponseDto {
  @ApiProperty() full_name!: string;
  @ApiProperty() email!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  school_id!: string | null;
}

export class StatementStudentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() admission_number!: string;
  @ApiProperty({ type: StatementStudentProfileResponseDto })
  profiles!: StatementStudentProfileResponseDto;
}

export class StatementStudentPageMetaResponseDto {
  @ApiProperty({ minimum: 0 }) total!: number;
  @ApiProperty({ minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

/** GET /finance/students/list-for-statements: one keyset page. */
export class StatementStudentPageResponseDto extends LiveKeysetModeDto {
  @ApiProperty({ type: [StatementStudentResponseDto], maxItems: 100 })
  data!: StatementStudentResponseDto[];
  @ApiProperty({ type: StatementStudentPageMetaResponseDto })
  meta!: StatementStudentPageMetaResponseDto;
}
