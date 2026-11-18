import { requireAppealReviewerWhenCaseLinked } from './employment-case-effect.helper';

describe('requireAppealReviewerWhenCaseLinked', () => {
  it('keyset-walks every linked decision and checks each distinct complaint', async () => {
    const decisions = Array.from({ length: 501 }, (_, i) => ({
      id: `d${String(i).padStart(4, '0')}`,
      complaint_id: i < 500 ? 'c1' : 'c2',
    }));
    const takes: unknown[] = [];
    const checked: string[] = [];
    const tx: any = {
      employment_decisions: {
        findMany: jest.fn(({ take, cursor }: any) => {
          takes.push(take);
          const start = cursor
            ? decisions.findIndex((d) => d.id === cursor.id) + 1
            : 0;
          return Promise.resolve(decisions.slice(start, start + take));
        }),
      },
      employment_complaint_case_roles: {
        findFirst: jest.fn().mockResolvedValue({}),
      },
    };
    jest
      .spyOn(
        await import('./employment-case-role.guard'),
        'requireCurrentCaseRole',
      )
      .mockImplementation((async (_t: any, _s: any, complaintId: string) => {
        checked.push(complaintId);
      }) as any);
    await requireAppealReviewerWhenCaseLinked(tx, 't', 'o', 's', 'u');
    expect(takes).toEqual([500, 500]);
    expect(checked).toEqual(['c1', 'c2']);
  });
});
