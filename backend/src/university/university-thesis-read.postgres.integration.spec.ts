/**
 * Feature 77 FR-025 (owner-decisions record O81): the DVC thesis figures and
 * lists are read from research_thesis_submissions only. Runs the shared cases
 * against a local PostgreSQL database carrying the whole migration chain,
 * through the same functions the DVC routes call and the real PrismaService.
 */
import type { Pool } from 'pg';
import {
  commitAsReplica,
  describeGuardedHistory,
  guardedHistoryDatabaseUrl,
  openPool,
  registerAdmissionCase,
} from '../common/guarded-history-postgres.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  universityDvcStats,
  universityThesisSubmissions,
} from './university-dvc-dashboard.helper';
import { dvcPendingPage } from './university-dvc-pending.helper';
import {
  fixtures,
  removeRows,
  thesisReadCases,
} from './university-thesis-read.cases.spec-helper';

registerAdmissionCase('FR-025 thesis reads');

describeGuardedHistory(
  'FR-025: thesis figures and lists come from research_thesis_submissions only',
  () => {
    let pool: Pool;
    let prisma: PrismaService;
    beforeAll(async () => {
      pool = openPool();
      await commitAsReplica(pool, removeRows + fixtures);
      process.env.DATABASE_URL = guardedHistoryDatabaseUrl();
      prisma = new PrismaService();
      await prisma.$connect();
    });
    afterAll(async () => {
      await prisma.$disconnect();
      await commitAsReplica(pool, removeRows);
      await pool.end();
    });

    thesisReadCases({
      stats: (context) => universityDvcStats(prisma, context),
      theses: (context) => universityThesisSubmissions(prisma, context),
      pending: (context, page, limit) =>
        dvcPendingPage(
          prisma,
          context.tenantId,
          'thesis',
          { page, limit },
          context.organizationScope,
        ),
    });
  },
);
