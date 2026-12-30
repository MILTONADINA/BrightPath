import { responseShapeMismatches } from '../common/testing/response-shape.spec-helper';
import { pageOf } from './attendance-page.helper';
import { CommittedMarkVersionPageDto } from './dto/attendance-commit-read.dto';
import { AttendancePolicyPageDto } from './dto/attendance-commit-response.dto';
import {
  ConfiguredRosterPageDto,
  ConfiguredSessionPageDto,
} from './dto/attendance-configured-session.dto';

/** Integration 09e1508886: the existing attendance keysets must declare their mode too. */
describe('INV-VERIFY-202 composed attendance live-keyset pages', () => {
  it('trims the probe without changing cursor identity or claiming a snapshot', () => {
    const rows = [{ id: 'row-1' }, { id: 'row-2' }, { id: 'row-3' }];
    expect(pageOf(rows, 2, (row) => row.id)).toEqual({
      pagination: 'LIVE_KEYSET',
      paging_mode: 'LIVE_KEYSET',
      data: [rows[0], rows[1]],
      meta: { limit: 2, hasMore: true, nextCursor: 'row-2' },
    });
    expect(rows).toHaveLength(3);
  });

  it('returns every terminal row with no next cursor, including the empty page', () => {
    const rows = [{ id: 'row-1' }];
    expect(pageOf(rows, 2, (row) => row.id)).toEqual({
      pagination: 'LIVE_KEYSET',
      paging_mode: 'LIVE_KEYSET',
      data: rows,
      meta: { limit: 2, hasMore: false, nextCursor: null },
    });
    expect(pageOf<{ id: string }>([], 2, (row) => row.id)).toEqual({
      pagination: 'LIVE_KEYSET',
      paging_mode: 'LIVE_KEYSET',
      data: [],
      meta: { limit: 2, hasMore: false, nextCursor: null },
    });
  });

  it.each([
    AttendancePolicyPageDto,
    ConfiguredSessionPageDto,
    ConfiguredRosterPageDto,
    CommittedMarkVersionPageDto,
  ])('%s publishes exactly the shared live-keyset envelope', (dto) => {
    const page = pageOf<{ id: string }>([], 2, (row) => row.id);
    expect(responseShapeMismatches(dto, page)).toEqual([]);
    expect(
      responseShapeMismatches(dto, { ...page, paging_mode: 'OFFSET' }),
    ).toContain('$.paging_mode: "OFFSET" is not in the declared enum');
    expect(
      responseShapeMismatches(dto, { ...page, pagination: 'OFFSET' }),
    ).toContain('$.pagination: "OFFSET" is not in the declared enum');
  });
});
