import { randomUUID } from 'crypto';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { GpaProjectionController } from './gpa-projection.controller';
import {
  assertGpaSourceUnchanged,
  freezeGpaGeneration,
} from './gpa-projection-source-mismatch.helper';
import { GpaProjectionService } from './gpa-projection.service';
import { gradeStaffSchoolWhere } from './grades-read-authorization.helper';

jest.mock('./grades-read-authorization.helper', () => ({
  gradeStaffSchoolWhere: jest.fn(),
}));
jest.mock('./gpa-projection-source-mismatch.helper', () => ({
  assertGpaSourceUnchanged: jest.fn(),
  freezeGpaGeneration: jest.fn(),
}));

const TENANT = '0a000000-0000-4000-8000-0000000000a1';
const USER = '0a000000-0000-4000-8000-0000000000b1';
const STUDENT = '0a000000-0000-4000-8000-0000000000c1';
const generation = (address: string) => ({
  generation: {
    ruleVersionNo: 2,
    address,
    sourceCount: 6,
    summary: { cumulativeGpa: 3.42, totalCredits: 18, totalGradePoints: 61.5 },
  },
});

/**
 * An in-memory gpa_projections table: `create` returns the whole row the real
 * client returns (generated id and created_at, every column of schema.prisma).
 */
function projectionsTable() {
  const rows: Record<string, unknown>[] = [];
  const newest = () =>
    [...rows].sort((a, b) => Number(b.version_no) - Number(a.version_no))[0] ??
    null;
  const table = {
    findFirst: jest.fn(({ where }: { where: { intent_id?: string } }) =>
      Promise.resolve(
        where.intent_id
          ? (rows.find((r) => r.intent_id === where.intent_id) ?? null)
          : newest(),
      ),
    ),
    create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
      const row = {
        id: randomUUID(),
        created_at: new Date('2026-11-20T09:00:00.000Z'),
        ...data,
      };
      rows.push(row);
      return Promise.resolve(row);
    }),
  };
  return table;
}

/** INV-CONTRACT-023: GPA publication publishes the gpa_projections row the service returns. */
describe('INV-CONTRACT-023 GPA projection publication matches its published DTO', () => {
  it('publish: version 1, an unchanged source, a superseding version and an intent replay', async () => {
    jest
      .mocked(gradeStaffSchoolWhere)
      .mockResolvedValue({ students: { organization_id: 'org' } } as never);
    jest.mocked(assertGpaSourceUnchanged).mockResolvedValue(undefined);
    const table = projectionsTable();
    const prisma: Record<string, unknown> = {
      student_program_enrollments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'enrolment' }),
      },
      gpa_projections: table,
    };
    prisma.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
      work(prisma),
    );
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const rules = { getCurrentRule: jest.fn().mockResolvedValue({ id: 'r' }) };
    const service = new GpaProjectionService(
      prisma as never,
      audit as never,
      rules as never,
    );
    const publish = (intent: string, address: string) => {
      jest
        .mocked(freezeGpaGeneration)
        .mockResolvedValueOnce(generation(address));
      return service.publish(TENANT, USER, STUDENT, {
        intent_id: intent,
      } as never);
    };
    const first = await publish(randomUUID(), 'sha256:aaa');
    const unchanged = await publish(randomUUID(), 'sha256:aaa');
    const intent = randomUUID();
    const superseding = await publish(intent, 'sha256:bbb');
    const replayed = await service.publish(TENANT, USER, STUDENT, {
      intent_id: intent,
    } as never);
    expect(first.supersedes).toBeNull();
    expect(unchanged.id).toBe(first.id);
    expect(superseding.supersedes).toBe(first.id);
    expect(replayed.id).toBe(superseding.id);
    const mismatches = [first, unchanged, superseding, replayed].flatMap(
      (body) =>
        routeResponseMismatches(GpaProjectionController, 'publish', body),
    );
    expect(mismatches).toEqual([]);
  });
});
