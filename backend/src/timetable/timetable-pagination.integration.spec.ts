import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { TimetableEntriesCrudController } from './timetable-entries-crud.controller';
import { TimetableEntriesService } from './timetable-entries.service';
import { TimetableService } from './timetable.service';

const rows = Array.from({ length: 101 }, (_, index) => ({
  id: `entry-${index + 1}`,
  tenant_id: 'tenant-1',
  created_at: new Date(2026, 0, 1, 0, 0, index),
  day_of_week: 'monday',
  period_number: index + 1,
}));

const prisma = {
  timetable_entries: {
    count: jest.fn().mockResolvedValue(rows.length),
    findMany: jest
      .fn()
      .mockImplementation(
        (query: { cursor?: { id: string }; skip?: number; take: number }) => {
          const cursorIndex = query.cursor
            ? rows.findIndex((row) => row.id === query.cursor?.id)
            : -1;
          const start = cursorIndex >= 0 ? cursorIndex + (query.skip ?? 0) : 0;
          return rows.slice(start, start + query.take);
        },
      ),
  },
};

describe('GET /timetables/entries pagination contract', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [TimetableEntriesCrudController],
      providers: [
        TimetableEntriesService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: TimetableService,
          inject: [TimetableEntriesService],
          useFactory: (entries: TimetableEntriesService) => ({
            findEntries: (tenantId: string, query: Record<string, unknown>) =>
              entries.findEntries(tenantId, query),
          }),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = {
            sub: 'user-1',
            tenant_id: 'tenant-1',
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => app.close());

  it('returns every tagged row over two real route requests with reconciled totals', async () => {
    const first = await request(app.getHttpServer())
      .get('/api/v1/timetables/entries')
      .query({ timetableId: 'not-a-uuid-is-ignored', limit: 100 })
      .expect(200);
    const second = await request(app.getHttpServer())
      .get('/api/v1/timetables/entries')
      .query({ limit: 100, after: first.body.meta.nextCursor })
      .expect(200);
    const allRows = [...first.body.data, ...second.body.data];

    expect(allRows).toHaveLength(101);
    expect(new Set(allRows.map((row) => row.id)).size).toBe(101);
    expect([allRows[0].id, allRows[99].id, allRows[100].id]).toEqual([
      'entry-1',
      'entry-100',
      'entry-101',
    ]);
    expect(first.body.meta.total).toBe(allRows.length);
    expect(second.body.meta.total).toBe(allRows.length);
    expect(second.body.meta.hasMore).toBe(false);
  });
});
