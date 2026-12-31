import { ApiProperty } from '@nestjs/swagger';

export class InstitutionRulesAuthorityPublicationDto {
  @ApiProperty({ format: 'uuid' })
  version_id!: string;

  @ApiProperty()
  version_no!: number;

  @ApiProperty()
  replayed!: boolean;
}
