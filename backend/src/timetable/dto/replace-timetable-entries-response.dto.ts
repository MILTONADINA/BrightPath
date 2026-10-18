import { ApiProperty } from '@nestjs/swagger';

export class ReplaceTimetableEntriesResponseDto {
  @ApiProperty({ enum: [true] })
  success!: true;

  @ApiProperty({ minimum: 0 })
  deleted!: number;

  @ApiProperty({ minimum: 0 })
  created!: number;
}
