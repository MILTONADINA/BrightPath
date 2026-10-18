import { ApiPropertyOptional, PickType } from '@nestjs/swagger';
import {
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import {
  LibraryBorrowerType,
  LibraryBorrowingStatus,
  LibraryFineStatus,
} from '../library-query.enums';

/** Numbered pages share the platform's defaults and maximums. */
export class LibraryPageQueryDto extends PickType(PaginationQueryDto, [
  'page',
  'limit',
] as const) {}

export class ListLegacyLibraryBooksQueryDto extends LibraryPageQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional({ enum: ['true', 'false'] })
  @IsOptional()
  @IsIn(['true', 'false'])
  available?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}

export class ListLegacyLibraryBorrowingsQueryDto extends LibraryPageQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  borrowerId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  bookId?: string;

  @ApiPropertyOptional({ enum: LibraryBorrowerType })
  @IsOptional()
  @IsEnum(LibraryBorrowerType)
  borrowerType?: LibraryBorrowerType;

  @ApiPropertyOptional({ enum: LibraryBorrowingStatus })
  @IsOptional()
  @IsEnum(LibraryBorrowingStatus)
  status?: LibraryBorrowingStatus;
}

export class ListLegacyLibraryFinesQueryDto extends LibraryPageQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ enum: LibraryFineStatus })
  @IsOptional()
  @IsEnum(LibraryFineStatus)
  status?: LibraryFineStatus;
}

/** Service-level filter shapes: page query plus the legacy route filters. */
export type LibraryBookFilters = LibraryPageQueryDto & {
  category?: string;
  available?: boolean;
  search?: string;
};
export type LibraryBorrowingFilters = LibraryPageQueryDto & {
  borrowerId?: string;
  bookId?: string;
  borrowerType?: 'student' | 'staff';
  status?: 'borrowed' | 'returned' | 'overdue';
};
export type LibraryFineFilters = LibraryPageQueryDto & {
  studentId?: string;
  status?: 'pending' | 'paid' | 'waived';
};
