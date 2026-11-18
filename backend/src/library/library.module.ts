import { Module } from '@nestjs/common';
import { LibraryController } from './library.controller';
import { LibraryTitlesController } from './library-titles.controller';
import { LibraryCopiesController } from './library-copies.controller';
import { LibraryLicencesController } from './library-licences.controller';
import { LibraryLicenceSeatsController } from './library-licence-seats.controller';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryReturnController } from './library-return.controller';
import { LibraryStudentController } from './library-student.controller';
import { LibraryFinesController } from './library-fines.controller';
import { LibraryResourcesController } from './library-resources.controller';
import { LibraryService } from './library.service';
import { LibraryBooksService } from './library-books.service';
import { LibraryTitlesService } from './library-titles.service';
import { LibraryCopiesService } from './library-copies.service';
import { LibraryLicencesService } from './library-licences.service';
import { LibraryLicenceSeatsService } from './library-licence-seats.service';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { LibraryResourcesService } from './library-resources.service';
import { LibraryCopyLoansController } from './library-copy-loans.controller';
import { LibraryCopyLoansService } from './library-copy-loans.service';
import { LibraryAllocationReservationsController } from './library-allocation-reservations.controller';
import { LibraryAllocationReservationsService } from './library-allocation-reservations.service';
import { LibraryLossesController } from './library-losses.controller';
import { LibraryLossesService } from './library-losses.service';
import { LibraryFineAppealsController } from './library-fine-appeals.controller';
import { LibraryFineAppealsService } from './library-fine-appeals.service';
import { LibraryCustodyReadsController } from './library-custody-reads.controller';
import { LibraryFineReadsController } from './library-fine-reads.controller';
import { LibraryReadsService } from './library-reads.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    LibraryController,
    LibraryTitlesController,
    LibraryCopiesController,
    LibraryCopyLoansController,
    LibraryAllocationReservationsController,
    LibraryLossesController,
    LibraryFineAppealsController,
    LibraryLicencesController,
    LibraryLicenceSeatsController,
    LibraryCirculationController,
    LibraryReturnController,
    LibraryStudentController,
    LibraryFinesController,
    LibraryResourcesController,
    LibraryCustodyReadsController,
    LibraryFineReadsController,
  ],
  providers: [
    LibraryService,
    LibraryBooksService,
    LibraryTitlesService,
    LibraryCopiesService,
    LibraryCopyLoansService,
    LibraryAllocationReservationsService,
    LibraryLossesService,
    LibraryFineAppealsService,
    LibraryLicencesService,
    LibraryLicenceSeatsService,
    LibraryCirculationService,
    LibraryBorrowingsService,
    LibraryResourcesService,
    LibraryReadsService,
  ],
  exports: [LibraryService],
})
export class LibraryModule {}
