import { WL_CODES } from '../common/graph-work-and-leave-policy-helper';
import { WorkLeaveException } from './dto/work-and-leave.dto';
import { assertSameLeaf } from './work-and-leave-leaf.helper';

const O1 = '11111111-1111-4111-8111-111111111111';
const O2 = '22222222-2222-4222-8222-222222222222';

describe('assertSameLeaf', () => {
  it('lets a missing row and a row of the same school through', () => {
    expect(() => assertSameLeaf(null, O1)).not.toThrow();
    expect(() => assertSameLeaf(undefined, O1)).not.toThrow();
    expect(() => assertSameLeaf({ organization_id: O1 }, O1)).not.toThrow();
  });

  it.each([
    ['another school', O2],
    ['no school', null],
  ])('answers a row of %s exactly like a missing record', (_label, org) => {
    let caught: unknown;
    try {
      assertSameLeaf({ organization_id: org }, O1);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(WorkLeaveException);
    expect((caught as WorkLeaveException).getStatus()).toBe(404);
    expect((caught as WorkLeaveException).code).toBe(WL_CODES.NOT_FOUND);
  });
});
