/** Row fields the shared selectors read from their lookup endpoints. */
export interface SubjectOption { id: string; name: string; code?: string | null }
export interface ClassOption { id: string; name: string; grade_levels?: { name?: string | null } | null }
export interface HouseOption { id: string; name: string; color?: string | null }
/** Academic year or term option. */
export interface PeriodOption { id: string; name: string; is_current?: boolean | null }
