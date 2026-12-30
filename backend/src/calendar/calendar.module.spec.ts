import { MODULE_METADATA } from '@nestjs/common/constants';
import type { Type } from '@nestjs/common';
import { CalendarModule } from './calendar.module';
import { CalendarController } from './calendar.controller';
import { CalendarToolsController } from './calendar-tools.controller';
import { CalendarEventsReadController } from './calendar-events-read.controller';
import { CalendarService } from './calendar.service';
import { CalendarEventsService } from './calendar-events.service';
import { CalendarAcademicService } from './calendar-academic.service';

const metadata = <T>(key: string) =>
  Reflect.getMetadata(key, CalendarModule) as T;

describe('CalendarModule', () => {
  it('serves the calendar write, tools and read controllers', () => {
    expect(metadata<Type[]>(MODULE_METADATA.CONTROLLERS)).toEqual([
      CalendarController,
      CalendarToolsController,
      CalendarEventsReadController,
    ]);
  });

  it('provides the calendar services and exports only the CalendarService facade', () => {
    expect(metadata<Type[]>(MODULE_METADATA.PROVIDERS)).toEqual([
      CalendarService,
      CalendarEventsService,
      CalendarAcademicService,
    ]);
    expect(metadata<Type[]>(MODULE_METADATA.EXPORTS)).toEqual([
      CalendarService,
    ]);
  });
});
