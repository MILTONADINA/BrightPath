import { Prisma } from '@prisma/client';
import { GradeReviewQueueService } from './grade-review-queue.service';
import { selectQueueIds } from './grade-review-queue-postgres.spec-helper';
import {
  g42Id,
  g42ListContract,
  g42Prisma,
  g42Table,
} from '../common/g42-list-semantics.spec-helper';
import type { AcademicActor } from './academic-publication-actor.helper';

jest.mock('./grade-target.helper', () => ({
  loadScopedAssessment: jest.fn().mockResolvedValue({}),
}));
jest.mock('./grade-review-queue.helper', () => ({
  ...jest.requireActual('./grade-review-queue.helper'),
  loadSignedPolicyStages: jest.fn().mockResolvedValue(null),
  loadPreparedLearners: jest.fn().mockResolvedValue(new Set()),
  loadReviewsByLearner: jest.fn().mockResolvedValue(new Map()),
}));
jest.setTimeout(120000);
const actor: AcademicActor = {
  tenantId: g42Id(1001),
  organizationId: g42Id(1002),
  actorId: g42Id(1003),
  roles: ['principal'],
  operation: 'academic-publication.grade.review-queue.read',
};
const assessmentId = g42Id(1004);
g42ListContract(
  'grade review/approval queue (actual PostgreSQL selection)',
  async () => {
    const row = (n: number) => ({
      id: g42Id(n),
      learner_id: g42Id(n),
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      assessment_id: assessmentId,
      version: 1,
      state: 'SUBMITTED',
      source: 'PORTAL',
      value: null,
      max_value: new Prisma.Decimal('100'),
      acted_at: new Date(0),
    });
    const rows = [2, 4, 6, 8, 10, 12].map(row);
    const table = g42Table(rows, 'learner_id');
    const read = jest.fn((query: Prisma.Sql) => {
      expect(query.values.at(-1)).toBeLessThanOrEqual(101);
      return Promise.resolve(selectQueueIds(rows, query));
    });
    const prisma = await g42Prisma({ $queryRaw: read, grade_versions: table });
    const service = new GradeReviewQueueService(prisma);
    return {
      binding: {
        endpoint: 'GET /academic-publication/grades/review-queue',
        keyKind: 'id',
        tenantId: actor.tenantId,
        schoolIds: [actor.organizationId],
        filter: {
          assessmentId,
          actorId: actor.actorId,
          operation: actor.operation,
          order: 'learner_id:asc',
        },
      },
      read,
      insert: (n) => {
        rows.push(row(n));
      },
      page: async (cursor, change, limit = 2) => {
        const out = await service.list(
          {
            ...actor,
            tenantId: change === 'tenant' ? g42Id(2001) : actor.tenantId,
            organizationId:
              change === 'school' ? g42Id(2002) : actor.organizationId,
          },
          {
            assessment_id: change === 'filter' ? g42Id(2004) : assessmentId,
            cursor,
            limit,
          },
        );
        return {
          ids: out.items.map((r) => r.version.learner_id),
          cursor: out.next_cursor,
        };
      },
    };
  },
);
