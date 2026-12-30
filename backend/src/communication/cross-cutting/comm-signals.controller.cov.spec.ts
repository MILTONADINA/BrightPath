import { CommSignalsController } from './comm-signals.controller';
import { measureCommOutboxSignals } from './comm-signal-measure.helper';

jest.mock('./comm-signal-measure.helper', () => ({
  measureCommOutboxSignals: jest.fn(async () => [{ signal: 'age' }]),
}));

describe('CommSignalsController', () => {
  it('reads aggregate signal ages', async () => {
    const prisma = { name: 'prisma' };
    const controller = new CommSignalsController(prisma as never);
    await expect(controller.read()).resolves.toEqual([{ signal: 'age' }]);
    expect(measureCommOutboxSignals).toHaveBeenCalledWith(
      prisma,
      expect.any(Date),
    );
  });
});
