import {
  CAPPED_LIST_MAX_LIMIT,
  cappedListWindow,
  emptyCappedPage,
} from './grades-capped-list.helper';

describe('capped grades list window', () => {
  it('clamps the page and returns an empty envelope for an unresolved tenant', () => {
    expect(cappedListWindow().limit).toBe(CAPPED_LIST_MAX_LIMIT);
    expect(cappedListWindow({ limit: 0 }).limit).toBe(1);
    expect(cappedListWindow({ limit: 500 }).take).toBe(
      CAPPED_LIST_MAX_LIMIT + 1,
    );
    expect(emptyCappedPage({ limit: 10 })).toEqual({
      data: [],
      meta: { total: 0, limit: 10, hasMore: false, nextCursor: null },
    });
  });
});
