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
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { GradesReadController } from './grades-read.controller';
import { GradesReadsService } from './grades-reads.service';
import { GradesService } from './grades.service';

const gradeRows = Array.from({ length: 101 }, (_, index) => ({
  id: `grade-${index + 1}`,
  tenant_id: 'tenant-1',
  student_id: '11111111-1111-4111-8111-111111111111',
  subject_id: `subject-${index + 1}`,
  marks_obtained: index + 1,
  max_marks: 101,
  created_at: new Date(2026, 0, 1, 0, 0, index),
  subjects: { id: `subject-${index + 1}`, name: `Subject ${index + 1}` },
  assessments: { terms: { id: 'term-2026' } },
}));

const prisma: any = {
  // US-52.1 / FR-002: rows and count are read in one snapshot.
  $queryRaw: jest
    .fn()
    .mockResolvedValue([{ now: new Date('2026-11-10T07:00:00.000Z') }]),
  $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
  grades: {
    count: jest.fn().mockResolvedValue(gradeRows.length),
    findMany: jest
      .fn()
      .mockImplementation(
        (query: { cursor?: { id: string }; skip?: number; take: number }) => {
          const cursorIndex = query.cursor
            ? gradeRows.findIndex((row) => row.id === query.cursor?.id)
            : -1;
          const start = cursorIndex >= 0 ? cursorIndex + (query.skip ?? 0) : 0;
          return gradeRows.slice(start, start + query.take);
        },
      ),
  },
};

describe('GET /grades/student/:studentId pagination contract', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [GradesReadController],
      providers: [
        GradesReadsService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: GradesService,
          inject: [GradesReadsService],
          useFactory: (reads: GradesReadsService) => ({
            findByStudent: (
              studentId: string,
              tenantId: string,
              termId: string | undefined,
              learnerOnly: boolean,
              query: Record<string, unknown>,
            ) =>
              reads.findByStudent(
                studentId,
                tenantId,
                termId,
                learnerOnly,
                query,
              ),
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
      .overrideGuard(ParentChildGuard)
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

  it('returns every tagged grade over two real route requests with reconciled totals', async () => {
    const first = await request(app.getHttpServer())
      .get('/api/v1/grades/student/11111111-1111-4111-8111-111111111111')
      .query({ limit: 100 })
      .expect(200);
    const second = await request(app.getHttpServer())
      .get('/api/v1/grades/student/11111111-1111-4111-8111-111111111111')
      .query({ limit: 100, after: first.body.meta.nextCursor })
      .expect(200);
    const rows = [...first.body.data, ...second.body.data];

    expect(rows).toHaveLength(101);
    expect(new Set(rows.map((row) => row.id)).size).toBe(101);
    expect([rows[0].id, rows[99].id, rows[100].id]).toEqual([
      'grade-1',
      'grade-100',
      'grade-101',
    ]);
    expect(first.body.meta.total).toBe(rows.length);
    expect(second.body.meta.total).toBe(rows.length);
    expect(second.body.meta.hasMore).toBe(false);
  });
});
