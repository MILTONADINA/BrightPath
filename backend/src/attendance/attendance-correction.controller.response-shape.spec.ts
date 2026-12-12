import { plainToInstance } from 'class-transformer';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  ACTOR,
  COMMIT,
  LEARNER_A,
  ORG,
  POLICY,
  SESSION,
  TENANT,
  commitRow,
} from './attendance-commit-fixture.spec-helper';
import { AttendanceCorrectionController } from './attendance-correction.controller';
import { AttendanceCorrectionService } from './attendance-correction.service';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { CorrectAttendanceMarkDto } from './dto/attendance-correction.dto';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

const INTENT = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const REASON = 'Registered late after the gate log was reconciled';

/** The whole attendance_corrections row the real client returns before `select`. */
const storedCorrection = (data: Record<string, unknown>) => ({
  id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  corrected_at: new Date('2026-11-10T10:00:00.000Z'),
  ...data,
});

/** INV-CONTRACT-023: a mark correction publishes what `toCorrectionView` returns. */
describe('INV-CONTRACT-023 attendance correction response matches its published DTO', () => {
  it('correct: the appended correction and the intent replay', async () => {
    jest.mocked(resolveGrantedAttendanceCohort).mockResolvedValue(ORG);
    const prisma = {
      audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
      ...auditFactsFake(),
      schools: { findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }) },
      $transaction: jest.fn(async (work: (tx: object) => Promise<unknown>) =>
        work(prisma),
      ),
      attendance_commits: {
        findFirst: jest.fn().mockResolvedValue({
          ...commitRow({ committed_at: new Date() }),
          tenant_id: TENANT,
          committed_by: ACTOR,
        }),
      },
      attendance_sessions: {
        findFirst: jest.fn().mockResolvedValue({ cohort_id: SESSION }),
      },
      attendance_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          configuration: {
            sessions: [{ id: 'morning' }],
            statuses: ['PRESENT', 'ABSENT'],
            correction_window_days: 7,
          },
        }),
      },
      attendance_commit_marks: {
        findFirst: jest.fn().mockResolvedValue({ learner_id: LEARNER_A }),
      },
      attendance_corrections: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve(storedCorrection(data)),
        ),
      },
    };
    const service = new AttendanceCorrectionService(
      selectHonouringPrisma(prisma) as never,
    );
    const dto = plainToInstance(CorrectAttendanceMarkDto, {
      intent_id: INTENT,
      learner_id: LEARNER_A,
      status: 'PRESENT',
      reason: REASON,
      base_version_no: 1,
    });
    const corrected = await service.correct(ACTOR, TENANT, [], COMMIT, dto);
    const stored = (await prisma.attendance_corrections.create.mock.results[0]
      .value) as Record<string, unknown>;
    prisma.attendance_corrections.findFirst.mockResolvedValue(stored);
    const replayed = await service.correct(ACTOR, TENANT, [], COMMIT, dto);
    expect(corrected.policy_version_id).toBe(POLICY);
    expect(replayed).toEqual(corrected);
    const mismatches = [corrected, replayed].flatMap((body) =>
      routeResponseMismatches(AttendanceCorrectionController, 'correct', body),
    );
    expect(mismatches).toEqual([]);
  });
});
