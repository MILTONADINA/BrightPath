import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { CreateSecurityRoundDto } from './security-ops.dto';

export class CreateGuardRoundDto extends CreateSecurityRoundDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Needed only when the guard holds the grant at several schools',
  })
  @IsOptional()
  @IsUUID()
  school_id?: string;
}

export class GuardRoundSchoolView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class GuardRoundSchoolList {
  @ApiProperty({ type: [GuardRoundSchoolView], maxItems: 100 })
  data!: GuardRoundSchoolView[];
}

export class GuardRoundRecorded {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() replayed!: boolean;
}
