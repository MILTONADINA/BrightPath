import { ApiProperty } from '@nestjs/swagger';

/** The latest version of one (field, purpose, audience) grant of the caller. */
export class AlumniOwnVisibilityGrantDto {
  @ApiProperty() field!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty() audience!: string;
  @ApiProperty({ enum: ['NONE', 'GRANTED', 'WITHDRAWN', 'EXPIRED'] })
  state!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, nullable: true }) window_end!: string | null;
}

/** At most 9 fields x 5 purposes x 2 audiences, so never paged. */
export class AlumniOwnVisibilityListDto {
  @ApiProperty({ type: [AlumniOwnVisibilityGrantDto] })
  data!: AlumniOwnVisibilityGrantDto[];
}
