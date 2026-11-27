import { foldAdmissionStatus } from './gateway-operation-admission-status.helper';

describe('admission status fold', () => {
  it('ignores an unknown operation and keeps one school id once', () => {
    const status = foldAdmissionStatus([
      { operation: 'NOT_AN_OP', organization_id: 'sch' },
      { operation: 'PROMPT', organization_id: 'sch-b' },
      { operation: 'PROMPT', organization_id: 'sch-b' },
      { operation: 'PAYOUT', organization_id: 'sch-a' },
    ]);
    expect(status.PROMPT).toEqual({
      admitted: true,
      organization_ids: ['sch-b'],
    });
    expect(status.PAYOUT).toEqual({
      admitted: true,
      organization_ids: ['sch-a'],
    });
    expect(status.MANDATE.admitted).toBe(false);
  });
});
