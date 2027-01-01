import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class GuardRoundSchoolParam {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  schoolId!: string;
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
