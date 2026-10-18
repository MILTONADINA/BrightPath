import { ApiProperty } from '@nestjs/swagger';

/** Outcome of a hard delete of an unused catalogue book. */
export class LibraryBookDeleteResponseDto {
  @ApiProperty({ type: 'integer', minimum: 0, maximum: 1 })
  count!: number;
}
