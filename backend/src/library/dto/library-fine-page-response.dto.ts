import { ApiProperty } from '@nestjs/swagger';
import { LibraryFineResponseDto } from './library-money-response.dto';

export class LibraryPageMetaDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 100000 })
  page!: number;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;
}

export class LibraryFinePageResponseDto {
  @ApiProperty({ type: Boolean, enum: [true] })
  success!: true;

  @ApiProperty({
    type: LibraryFineResponseDto,
    isArray: true,
    maxItems: 100,
  })
  data!: LibraryFineResponseDto[];

  @ApiProperty({ type: LibraryPageMetaDto })
  meta!: LibraryPageMetaDto;
}
