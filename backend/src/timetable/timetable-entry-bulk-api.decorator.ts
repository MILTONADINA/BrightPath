import { ApiBody, getSchemaPath } from '@nestjs/swagger';
import {
  CreateTimetableEntryDto,
  MAX_BULK_TIMETABLE_ENTRIES,
} from './dto/timetable.dto';

/**
 * Describe the preserved raw-array wire shape explicitly. Reflection otherwise
 * publishes `array<string>` with no limit, hiding both the entry contract and
 * the locked-transaction availability bound from generated clients.
 */
export const ApiBulkTimetableEntriesBody = () =>
  ApiBody({
    schema: {
      type: 'array',
      maxItems: MAX_BULK_TIMETABLE_ENTRIES,
      items: { $ref: getSchemaPath(CreateTimetableEntryDto) },
    },
  });
