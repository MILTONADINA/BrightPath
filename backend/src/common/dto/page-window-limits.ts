/**
 * Page bounds shared by the paging DTOs. Constants only, so a cursor-only list
 * that needs the cap does not import offset arithmetic (INV-VERIFY-202).
 */
export const PAGE_WINDOW_DEFAULT_LIMIT = 100;
export const PAGE_WINDOW_MAX_LIMIT = 100;
/** Cap on `page` so a huge value cannot emit an unbounded SQL OFFSET. */
export const PAGE_WINDOW_MAX_PAGE = 100000;
