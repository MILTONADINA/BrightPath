import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from './supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { asPrisma } from '../common/testing/in-memory-where';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { GradesReadController } from '../grades/grades-read.controller';
import { GradesService } from '../grades/grades.service';
import { GradesReadsService } from '../grades/grades-reads.service';
import { CalendarEventsReadController } from '../calendar/calendar-events-read.controller';
import { CalendarService } from '../calendar/calendar.service';
import { CalendarEventsService } from '../calendar/calendar-events.service';
import {
  authenticate,
  opacityWorld,
  refusal,
  LOCAL,
  SIBLING,
  FOREIGN,
  MISSING,
} from './school-existence-opacity.spec-helper';

describe('SEC-068 / SEC-093 school object existence opacity (HTTP)', () => {
  let app: INestApplication;
  const db = opacityWorld('teacher');
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [GradesReadController, CalendarEventsReadController],
      providers: [
        { provide: PrismaService, useValue: db },
        {
          provide: GradesService,
          useValue: new GradesReadsService(asPrisma(db)),
        },
        {
          provide: CalendarService,
          useValue: new CalendarEventsService(asPrisma(db)),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authenticate)
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(async () => app.close());

  it.each([
    ['SEC-068', '/grades/student/'],
    ['SEC-093', '/calendar/events/'],
  ])(
    '%s sibling, absent and foreign ids have identical 404 bodies',
    async (_id, route) => {
      const read = (id: string) =>
        request(app.getHttpServer())
          .get(route + id)
          .set('x-request-id', LOCAL);
      const sibling = await read(SIBLING);
      const absent = await read(MISSING);
      const foreign = await read(FOREIGN);
      expect(sibling.status).toBe(404);
      expect(refusal(sibling)).toEqual(refusal(absent));
      expect(refusal(sibling)).toEqual(refusal(foreign));
      const own = await request(app.getHttpServer()).get(route + LOCAL);
      expect(own.status).toBe(200);
    },
  );
});
