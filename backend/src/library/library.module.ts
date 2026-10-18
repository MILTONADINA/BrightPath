import { Module } from '@nestjs/common';
import { LibraryController } from './library.controller';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryStudentController } from './library-student.controller';
import { LibraryFinesController } from './library-fines.controller';
import { LibraryExpiryCronController } from './library-expiry-cron.controller';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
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
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module';
import {
  LibraryCustodyCirculationGuard,
  LibraryLegacyCirculationGuard,
} from './library-circulation-mode.guard';

@Module({
  imports: [PrismaModule, FeatureFlagsModule],
  controllers: [
    LibraryController,
    LibraryCirculationController,
    LibraryStudentController,
    LibraryFinesController,
    LibraryResourcesController,
    LibraryExpiryCronController,
  ],
  providers: [
    LibraryService,
    LibraryBooksService,
    LibraryCirculationService,
    LibraryBorrowingsService,
    LibraryResourcesService,
    LibraryLegacyCirculationGuard,
    LibraryCustodyCirculationGuard,
    CronSecretGuard,
    // The finance ledger (features 18/19) binds this port; until it does, no
    // obligation can be created (fail closed).
    { provide: LIBRARY_FINE_LEDGER, useClass: UnavailableLibraryFineLedger },
  ],
  exports: [LibraryService],
})
export class LibraryModule {}
