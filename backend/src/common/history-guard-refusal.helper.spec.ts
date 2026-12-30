import { Prisma } from '@prisma/client';
import {
  isHistoryGuardRefusal,
  refuseOnHistoryGuard,
} from './history-guard-refusal.helper';

/** The shape Prisma gives a trigger exception raised during an ORM write. */
function unknownRequest(
  message: string,
): Prisma.PrismaClientUnknownRequestError {
  return new Prisma.PrismaClientUnknownRequestError(message, {
    clientVersion: 'test',
  });
}

const GUARD_MESSAGE =
  'Error occurred during query execution: ConnectorError(PostgresError { code: "23514", message: "grade_appeals.history_guard", detail: Some("decision_already_recorded") })';

describe('history guard refusal (gate 73, INV-TENANCY-030)', () => {
  it('recognises the guard of the named table by message and SQLSTATE', () => {
    expect(
      isHistoryGuardRefusal(unknownRequest(GUARD_MESSAGE), 'grade_appeals'),
    ).toBe(true);
  });

  it('recognises the SQLSTATE carried in meta.code (raw query)', () => {
    const raw = new Prisma.PrismaClientKnownRequestError(
      'Raw query failed. Message: `grade_appeals.history_guard`',
      { code: 'P2010', clientVersion: 'test', meta: { code: '23514' } },
    );
    expect(isHistoryGuardRefusal(raw, 'grade_appeals')).toBe(true);
  });

  it.each([
    [
      'another table guard',
      unknownRequest(GUARD_MESSAGE),
      'grade_publications',
    ],
    [
      'the guard name without SQLSTATE 23514',
      unknownRequest('grade_appeals.history_guard'),
      'grade_appeals',
    ],
    ['a message that is not a string', { message: 42 }, 'grade_appeals'],
    ['a non-object', 'grade_appeals.history_guard 23514', 'grade_appeals'],
    ['null', null, 'grade_appeals'],
  ])('does not mistake %s for the guard', (_label, error, table) => {
    expect(isHistoryGuardRefusal(error, table)).toBe(false);
  });

  it('turns the refusal into the declared error', async () => {
    const declared = new Error('declared');
    await expect(
      refuseOnHistoryGuard(
        Promise.reject(unknownRequest(GUARD_MESSAGE)),
        'grade_appeals',
        () => declared,
      ),
    ).rejects.toBe(declared);
  });

  it('rethrows any other failure unchanged and returns a successful write', async () => {
    const other = new Error('connection reset');
    await expect(
      refuseOnHistoryGuard(
        Promise.reject(other),
        'grade_appeals',
        () => new Error('declared'),
      ),
    ).rejects.toBe(other);
    await expect(
      refuseOnHistoryGuard(
        Promise.resolve({ count: 1 }),
        'grade_appeals',
        () => new Error('declared'),
      ),
    ).resolves.toEqual({ count: 1 });
  });
});
