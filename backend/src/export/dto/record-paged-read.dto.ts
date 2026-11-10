import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const SHA256_HEX = /^[a-f0-9]{64}$/;

export class PagedReadPageDto {
  @ApiProperty({
    description: 'Digest of this page captured at SNAPSHOT_BOUND (hex SHA-256)',
  })
  @Matches(SHA256_HEX)
  snapshot_digest!: string;

  @ApiProperty({
    description: 'Digest of the same page read during generation (hex SHA-256)',
  })
  @Matches(SHA256_HEX)
  read_digest!: string;

  @ApiProperty({ minimum: 0, maximum: 100 })
  @IsInt()
  @Min(0)
  @Max(100)
  row_count!: number;
}

export class RecordPagedReadDto {
  @ApiProperty({
    type: [PagedReadPageDto],
    minItems: 1,
    maxItems: 500,
    description: 'Pages in read order; each page holds at most 100 rows',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => PagedReadPageDto)
  pages!: PagedReadPageDto[];
}
