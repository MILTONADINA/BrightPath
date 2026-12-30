import { runIndependently } from './transcript-activation-evidence.helper';

describe('runIndependently', () => {
  it('keeps a thrown case as that case failed result', async () => {
    const cases = await runIndependently([
      {
        code: 'ok',
        run: () => ({ code: 'ok', status: 'passed', detail: 'fine' }),
      },
      {
        code: 'boom',
        run: () => {
          throw new Error('nope');
        },
      },
      {
        code: 'odd',
        run: () => {
          throw 'x';
        },
      },
    ]);
    expect(cases.map((c) => c.status)).toEqual(['passed', 'failed', 'failed']);
    expect(cases[1].detail).toContain('Error');
    expect(cases[2].detail).toContain('unknown error');
  });
});
