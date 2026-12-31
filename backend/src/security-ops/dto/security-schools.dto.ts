import { ApiProperty } from '@nestjs/swagger';

export class SecuritySchoolView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() label!: string;
}

export class SecuritySchoolList {
  @ApiProperty({ type: [SecuritySchoolView], maxItems: 200 })
  data!: SecuritySchoolView[];
}
