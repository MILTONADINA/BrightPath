import { storedAnswer } from './stored-answer.helper';

describe('storedAnswer', () => {
  it('opens the envelope the application stores', () => {
    const record = { id: 'r-1' };
    expect(storedAnswer({ success: true, data: record, meta: {} })).toBe(
      record,
    );
  });

  it('leaves a record that only has a data field of its own, and null, as they are', () => {
    const record = { id: 'r-1', data: 'own field' };
    expect(storedAnswer(record)).toBe(record);
    expect(storedAnswer(null)).toBeNull();
  });
});
