describe('outer', () => {
  describe('inner', () => {
    test('green', () => { expect(1).toBe(1); });
    test('assertion red', () => { expect(1, 'REVIEWED_ASSERTION').toBe(2); });
    test('runtime red', () => { throw new Error('AssertionError REVIEWED_ASSERTION'); });
    test('unhandled red', async () => {
      Promise.reject(new Error('UNRELATED_RUNTIME_FAILURE'));
      await new Promise(resolve => setTimeout(resolve, 20));
      expect(1, 'REVIEWED_ASSERTION').toBe(2);
    });
    test('dynamic skip', context => { context.skip(); });
    test('inverted failure', { fails: true }, () => { expect(1).toBe(2); });
    let attempts = 0;
    test('retry', { retry: 1 }, () => { expect(++attempts).toBe(2); });
    test('repeat', { repeats: 1 }, () => { expect(1).toBe(1); });
    test('duplicate leaf', () => { expect(1).toBe(1); });
  });
  describe('sibling', () => {
    test('duplicate leaf', () => { expect(1).toBe(1); });
  });
  describe.skip('empty skipped suite', () => {});
  describe('setup failure', () => {
    beforeAll(() => { throw new Error('SETUP_FAILURE'); });
    test('selected', () => { expect(1).toBe(1); });
  });
  describe('teardown failure', () => {
    afterAll(() => { throw new Error('TEARDOWN_FAILURE'); });
    test('selected', () => { expect(1).toBe(1); });
  });
});
