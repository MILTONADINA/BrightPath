import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

// Literal unions match the service filter types (library-circulation/fines).
const BORROWER_TYPES = ['student', 'staff'] as const;
const BORROWING_STATUSES = ['borrowed', 'returned', 'overdue'] as const;
const FINE_STATUSES = ['pending', 'paid', 'waived'] as const;

/**
 * FR-002 (BP-GLOBAL-AC-002): query strings on the existing library list routes
 * are validated by a bounded DTO. Before this, the routes read raw
 * `@Query('x')` strings, which the global ValidationPipe never checks, so an
 * unbounded search or a non-UUID filter reached Prisma unvalidated.
 */
export class LibraryBookListQueryDto {
  @ApiPropertyOptional({ description: 'Category filter', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  category?: string;

  @ApiPropertyOptional({
    description: 'Availability filter',
    enum: ['true', 'false'],
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  available?: string;

  @ApiPropertyOptional({
    description: 'Title, author or ISBN search',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}

export class LibraryBorrowingListQueryDto {
  @ApiPropertyOptional({ description: 'Borrower user ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  borrowerId?: string;

  @ApiPropertyOptional({ description: 'Book ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  bookId?: string;

  @ApiPropertyOptional({ description: 'Borrower type', enum: BORROWER_TYPES })
  @IsOptional()
  @IsIn(BORROWER_TYPES)
  borrowerType?: (typeof BORROWER_TYPES)[number];

  @ApiPropertyOptional({
    description: 'Borrowing status',
    enum: BORROWING_STATUSES,
  })
  @IsOptional()
  @IsIn(BORROWING_STATUSES)
  status?: (typeof BORROWING_STATUSES)[number];
}

export class LibraryStudentListQueryDto {
  @ApiPropertyOptional({ description: 'Student ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;
}

export class LibraryFineListQueryDto extends LibraryStudentListQueryDto {
  @ApiPropertyOptional({ description: 'Fine status', enum: FINE_STATUSES })
  @IsOptional()
  @IsIn(FINE_STATUSES)
  status?: (typeof FINE_STATUSES)[number];
}
