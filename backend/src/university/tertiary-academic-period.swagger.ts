import { UniversityTertiaryAcademicPeriodWriteView } from './dto/university-tertiary-response.dto';

/** OpenAPI texts of the academic period controller. */
export const PUBLISH_OPERATION = {
  summary:
    'Publish a drafted academic period version; not by its author (FR-002)',
};
export const PUBLISH_APPLIED = {
  status: 200,
  type: UniversityTertiaryAcademicPeriodWriteView,
  description: 'Version applied or replayed',
};
export const PUBLISH_INVALID = {
  status: 422,
  description:
    'Model not selected, invalid timezone, missing or invalid date, invalid interval order or break outside term',
};
export const LIST_OPERATION = {
  summary:
    'List up to 100 versions of one academic period, oldest first (FR-002)',
};
export const EFFECTIVE_OPERATION = {
  summary:
    'Resolve the academic period version effective on a calendar date (FR-002)',
};
