import { ApiResponse } from '@nestjs/swagger';
import { LibraryFineAppealView } from './dto/library-write-response.dto';

/**
 * INV-CONTRACT-023: the 201 of POST fine-appeals/:id/decision. The decision
 * returns the whole library_fine_appeals row it re-reads after the
 * compare-and-set (`decideLibraryFineAppeal`), and its intent replay reads the
 * same row, so it publishes the row `fileAppeal` already publishes. Kept out
 * of LibraryFineAppealsController for its 150-line cap.
 */
export function ApiFineAppealDecisionCreated(): MethodDecorator {
  return ApiResponse({
    status: 201,
    type: LibraryFineAppealView,
    description: 'Decision recorded',
  });
}
