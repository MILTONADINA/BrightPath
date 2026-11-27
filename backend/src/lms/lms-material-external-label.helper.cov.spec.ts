import { externalResourceState } from './lms-content.helper';
import { loadExternalRegistry } from './lms-content-config.helper';
import { externalLabelsFor } from './lms-material-external-label.helper';

jest.mock('./lms-content-config.helper', () => ({
  loadExternalRegistry: jest.fn(),
}));
jest.mock('./lms-content.helper', () => ({
  externalResourceState: jest.fn(() => ({ state: 'unavailable' })),
}));

const load = loadExternalRegistry as jest.Mock;

describe('externalLabelsFor', () => {
  beforeEach(() => load.mockReset());

  it('labels only rows that have a url, once per school', async () => {
    load.mockImplementation(async (_p: unknown, _t: string, school: string) =>
      school === 'org-1' ? [{ host: 'example.com' }] : [],
    );
    const map = await externalLabelsFor({} as never, 't1', [
      {
        id: 'a',
        organization_id: 'org-1',
        external_url: 'https://example.com/a',
      },
      { id: 'b', organization_id: 'org-1', external_url: null },
      {
        id: 'c',
        organization_id: 'org-2',
        external_url: 'https://example.com/c',
      },
    ]);
    expect(map.has('b')).toBe(false);
    expect(map.get('a')).toBeDefined();
    expect(map.get('c')).toBeDefined();
    expect(load).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledWith(expect.anything(), 't1', 'org-1');
  });

  it('returns an empty map when nothing is external', async () => {
    const map = await externalLabelsFor({} as never, 't1', [
      { id: 'b', organization_id: 'org-1', external_url: null },
    ]);
    expect(map.size).toBe(0);
    expect(load).not.toHaveBeenCalled();
  });
});
