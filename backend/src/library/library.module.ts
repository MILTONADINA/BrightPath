import { Module } from '@nestjs/common';
import { LibraryController } from './library.controller';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryFinesController } from './library-fines.controller';
import { LibraryService } from './library.service';
import { LibraryBooksService } from './library-books.service';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    LibraryController,
    LibraryCirculationController,
    LibraryFinesController,
  ],
  providers: [
    LibraryService,
    LibraryBooksService,
    LibraryCirculationService,
    LibraryBorrowingsService,
  ],
  exports: [LibraryService],
})
export class LibraryModule {}
