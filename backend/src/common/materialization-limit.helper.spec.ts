import { PayloadTooLargeException } from '@nestjs/common';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from './materialization-limit.helper';

describe('INV-TRUTH-006 exhaustive materialisation ceiling', () => {
  it('admits a page that reaches the fixed ceiling exactly', () => {
    expect(() =>
      assertMaterializationWithinLimit(199_999, 1, 'tenant report'),
    ).not.toThrow();
  });

  it('fails before a page would exceed the ceiling and tells callers to narrow', () => {
    expect(() =>
      assertMaterializationWithinLimit(200_000, 1, 'tenant report'),
    ).toThrow(PayloadTooLargeException);
    expect(() =>
      assertMaterializationWithinLimit(200_000, 1, 'tenant report'),
    ).toThrow(
      'tenant report exceeded the 200,000-row materialisation ceiling; narrow the request',
    );
  });

  it('charges eagerly materialised nested rows against the same ceiling', () => {
    const page = [{ children: [{ id: 1 }, { id: 2 }, { id: 3 }] }];
    const incoming = materializedPageWeight(page, (row) => row.children.length);

    expect(incoming).toBe(4);
    expect(() =>
      assertMaterializationWithinLimit(199_997, incoming, 'nested report'),
    ).toThrow(PayloadTooLargeException);
  });

  it.each([
    [-1, 1],
    [1, -1],
    [Number.MAX_SAFE_INTEGER + 1, 0],
  ])('fails closed for invalid row counts (%p, %p)', (current, incoming) => {
    expect(() =>
      assertMaterializationWithinLimit(current, incoming, 'tenant report'),
    ).toThrow(PayloadTooLargeException);
  });
});
