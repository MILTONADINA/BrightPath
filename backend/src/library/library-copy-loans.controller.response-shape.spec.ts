import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  forEachRowMode,
  schemaRow,
  shapeUuid,
  SHAPE_TENANT,
  type RowMode,
} from '../boarding/schema-row-prisma.spec-helper';
import { LibraryCopyLoansController } from './library-copy-loans.controller';
import { LibraryCopyLoansService } from './library-copy-loans.service';
import {
  LIBRARIAN,
  libraryShapeFake,
  replayLastIntent,
} from './library-shape.spec-helper';

/** INV-CONTRACT-023: a copy loan returns the whole library_borrowings row it creates. */
async function loanScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryCopyLoansService(fake.client);
  const data = {
    copy_id: shapeUuid('library_copies.id'),
    borrower_id: shapeUuid('student_id'),
    borrower_type: 'student' as const,
    due_date: '2026-02-01',
    expected_version: 3,
    intent_id: shapeUuid('loan-intent'),
  };
  const copy = schemaRow('library_copies', mode, {
    status: 'available',
    custody_version: 3,
  });
  fake.queue('library_copies.findFirst', copy);
  // A legacy book row exists for the title only in `filled` (book_id is null otherwise).
  fake.queue(
    'library_books.findFirst',
    mode === 'filled' ? { id: shapeUuid('library_books.id') } : null,
  );
  const first = await service.commitCopyLoan(data, SHAPE_TENANT, LIBRARIAN);
  fake.queue('library_copies.findFirst', copy);
  replayLastIntent(fake);
  fake.queue(
    'library_borrowings.findFirst',
    () => fake.created.library_borrowings[0],
  );
  const replay = await service.commitCopyLoan(data, SHAPE_TENANT, LIBRARIAN);
  expect(fake.created.library_borrowings).toHaveLength(1);
  return [first, replay].flatMap((body) =>
    routeResponseMismatches(LibraryCopyLoansController, 'commitCopyLoan', body),
  );
}

describe('INV-CONTRACT-023 library copy-loan response matches its published DTO', () => {
  it('commitCopyLoan: the committed loan and its intent replay', async () => {
    expect(await forEachRowMode(loanScenario)).toEqual([]);
  });
});
