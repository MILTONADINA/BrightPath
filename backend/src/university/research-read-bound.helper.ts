import { CURSOR_LIST_MAX_LIMIT } from '../common/cursor-list-page.helper';

/**
 * Ceiling for one complete per-project or per-staff research fact read
 * (grants, qualifications, conflict declarations, ethics approvals, proposal
 * versions). feature-77 sets no count, so this reuses the platform page
 * ceiling; a larger set is refused, never truncated.
 */
export const RESEARCH_FACT_READ_BOUND = CURSOR_LIST_MAX_LIMIT;
