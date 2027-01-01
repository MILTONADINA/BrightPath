import { SetMetadata } from '@nestjs/common';

export const SCHOOL_DATA_EXPORT_KEY = 'school_data_export';

/**
 * Feature 36 FR-018c AC2 (J136): the handler takes a school's own data out.
 * Lifecycle cancellation and an unpaid subscription do not close it; its own
 * authentication, permission and release admission still decide.
 */
export const SchoolDataExport = () => SetMetadata(SCHOOL_DATA_EXPORT_KEY, true);
