import { ApiProperty } from '@nestjs/swagger';

/** The one tenant an operator is about to activate: id and name, nothing else. */
export class TenancyLifecycleActivationSubjectDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) name!: string;
}
