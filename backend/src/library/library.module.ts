import { Module } from '@nestjs/common';
import { LibraryController } from './library.controller';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryStudentController } from './library-student.controller';
import { LibraryFinesController } from './library-fines.controller';
import { LibraryResourcesController } from './library-resources.controller';
import { LibraryService } from './library.service';
import { LibraryBooksService } from './library-books.service';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { LibraryResourcesService } from './library-resources.service';
import {
  LIBRARY_FINE_LEDGER,
  UnavailableLibraryFineLedger,
} from './library-fine-transitions.helper';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    LibraryController,
    LibraryCirculationController,
    LibraryStudentController,
    LibraryFinesController,
    LibraryResourcesController,
  ],
  providers: [
    LibraryService,
    LibraryBooksService,
    LibraryCirculationService,
    LibraryBorrowingsService,
    LibraryResourcesService,
    // The finance ledger (features 18/19) binds this port; until it does, no
    // obligation can be created (fail closed).
    { provide: LIBRARY_FINE_LEDGER, useClass: UnavailableLibraryFineLedger },
  ],
  exports: [LibraryService],
})
export class LibraryModule {}
