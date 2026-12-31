import { ApiProperty } from '@nestjs/swagger';

export class CurrentEmploymentTransitionView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  transition_type!: string;

  @ApiProperty({ format: 'date' })
  effective_date!: string;
}

export class CurrentEmploymentTransitionResponseDto {
  @ApiProperty({ type: CurrentEmploymentTransitionView, nullable: true })
  current!: CurrentEmploymentTransitionView | null;
}
