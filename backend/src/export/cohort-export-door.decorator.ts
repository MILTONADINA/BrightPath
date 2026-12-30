import { AdmitsAnySchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import {
  cohortExportDoorCapabilities,
  type CohortExportAction,
} from '../common/capabilities/api-cohort-export.capabilities';

/** The grant door of one export route action (feature 30 FR-072c). */
export const CohortExportDoor = (action: CohortExportAction) =>
  AdmitsAnySchoolGrant(cohortExportDoorCapabilities(action));
