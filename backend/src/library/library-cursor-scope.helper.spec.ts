import { BadRequestException } from '@nestjs/common';
import { encodeCreatedAtCursor } from '../common/keyset-pagination.helper';
import { libraryCursorArgs } from './library-cursor-scope.helper';

const ROW = {
  id: '11111111-2222-4333-8444-555555555555',
  created_at: new Date('2026-01-02T03:04:05.000Z'),
};

describe('libraryCursorArgs', () => {
  it('resumes after a cursor row that lies inside the caller scope', async () => {
    const count = jest.fn().mockResolvedValue(1);
    const args = await libraryCursorArgs(encodeCreatedAtCursor(ROW), count);
    expect(count).toHaveBeenCalledWith(ROW.id);
    expect(args).toEqual({ cursor: { id: ROW.id }, skip: 1 });
  });

  it('refuses a cursor row outside the scope exactly like a malformed token', async () => {
    const outside = libraryCursorArgs(
      encodeCreatedAtCursor(ROW),
      jest.fn().mockResolvedValue(0),
    );
    await expect(outside).rejects.toBeInstanceOf(BadRequestException);
    const malformed = libraryCursorArgs('not-a-cursor', jest.fn()).catch(
      (e: BadRequestException) => e.message,
    );
    await expect(outside.catch((e) => e.message)).resolves.toBe(
      await malformed,
    );
  });

  it('needs no lookup when there is no cursor', async () => {
    const count = jest.fn();
    expect(await libraryCursorArgs(undefined, count)).toEqual({});
    expect(count).not.toHaveBeenCalled();
  });
});
