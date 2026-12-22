/** GR-AC4: the learner of a result is matched on tenant and school. */
import { randomUUID } from 'crypto';
import {
  MemoryTable,
  governedMemory,
} from '../release-control/governed/testing/governed-memory.spec-helper';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import type { PrismaService } from '../prisma/prisma.service';
import { KcseResultsService } from './governed-kcse-results.service';

const scope = { tenantId: randomUUID(), organizationId: randomUUID() };

describe('GR-AC4 exam result learner', () => {
  it('refuses a learner row of another tenant under the same school id', async () => {
    const students = new MemoryTable();
    const studentId = randomUUID();
    students.rows.push({
      id: studentId,
      tenant_id: randomUUID(),
      organization_id: scope.organizationId,
      deleted_at: null,
    });
    const prisma = governedMemory({ students }) as unknown as PrismaService;
    const service = new KcseResultsService(
      prisma,
      new GovernedRecords(prisma),
      {
        canDraft: () => Promise.resolve(true),
        isNamedApprover: () => Promise.resolve(true),
      },
    );
    await expect(
      service.draft(scope, randomUUID(), randomUUID(), {
        organizationId: scope.organizationId,
        action: 'RECORD',
        studentId,
        subjectId: randomUUID(),
        year: 2030,
      }),
    ).rejects.toThrow('No current learner');
  });
});
