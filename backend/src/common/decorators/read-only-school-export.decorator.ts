import { SetMetadata } from '@nestjs/common';

export const READ_ONLY_SCHOOL_EXPORT_KEY = 'subscription:read-only-export';

/**
 * Feature 36 J135: a POST that only exports the school's or a person's own
 * records, so a school with no paid plan can still take them out. Never put it
 * on a route that moves money or changes a record.
 */
export const ReadOnlySchoolExport = () =>
  SetMetadata(READ_ONLY_SCHOOL_EXPORT_KEY, true);
