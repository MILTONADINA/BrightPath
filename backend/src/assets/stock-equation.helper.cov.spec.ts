import { deriveStockEquation } from './stock-equation.helper';

describe('stock equation unknown bucket', () => {
  it('rejects a movement whose bucket is not one of the three', () => {
    expect(() =>
      deriveStockEquation(
        'box',
        [{ unit: 'box', bucket: 'LOST', quantity: '1' }],
        [],
      ),
    ).toThrow('Unknown stock bucket LOST');
  });
});
