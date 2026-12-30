import { AlumniRecordsService } from './alumni-records.service';

jest.mock('./alumni-list.helper', () => ({
  listAlumniPage: jest.fn(),
}));
jest.mock('./alumni-disclosure.helper', () => ({
  discloseForStaff: jest.fn(async (_p, _t, _s, rows) =>
    rows.map((row: object) => ({ ...row, disclosed: true })),
  ),
}));

import { listAlumniPage } from './alumni-list.helper';

describe('AlumniRecordsService.findAllAlumni', () => {
  it('discloses the page inside the caller tenant and scope', async () => {
    (listAlumniPage as jest.Mock).mockResolvedValue({
      data: [{ id: 'alum-1' }],
      next_cursor: null,
    });
    const service = new AlumniRecordsService({} as never);
    const scope = { tenantWide: false, organizationIds: ['org-test-1'] };
    await expect(
      service.findAllAlumni('tenant-test-1', scope, { limit: 5 }),
    ).resolves.toEqual({
      data: [{ id: 'alum-1', disclosed: true }],
      next_cursor: null,
    });
    expect(listAlumniPage).toHaveBeenCalledWith(
      expect.anything(),
      'tenant-test-1',
      scope,
      { limit: 5 },
    );
  });
});
