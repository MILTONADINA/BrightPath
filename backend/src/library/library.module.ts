import { Module } from '@nestjs/common';
import { LibraryController } from './library.controller';
import { LibraryTitlesController } from './library-titles.controller';
import { LibraryCopiesController } from './library-copies.controller';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryReturnController } from './library-return.controller';
import { LibraryStudentController } from './library-student.controller';
import { LibraryFinesController } from './library-fines.controller';
import { LibraryResourcesController } from './library-resources.controller';
import { LibraryService } from './library.service';
import { LibraryBooksService } from './library-books.service';
import { LibraryTitlesService } from './library-titles.service';
import { LibraryCopiesService } from './library-copies.service';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { LibraryResourcesService } from './library-resources.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    LibraryController,
    LibraryTitlesController,
    LibraryCopiesController,
    LibraryCirculationController,
    LibraryReturnController,
    LibraryStudentController,
    LibraryFinesController,
    LibraryResourcesController,
  ],
  providers: [
    LibraryService,
    LibraryBooksService,
    LibraryTitlesService,
    LibraryCopiesService,
    LibraryCirculationService,
    LibraryBorrowingsService,
    LibraryResourcesService,
  ],
  exports: [LibraryService],
})
export class LibraryModule {}
