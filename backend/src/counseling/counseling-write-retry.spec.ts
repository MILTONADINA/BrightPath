import { Prisma } from '@prisma/client';
import { CounselingCaseOpenService } from './counseling-case-open.service';
import { CounselingSupportPlanService } from './counseling-support-plan.service';
import { CounselingSafetyActionService } from './counseling-safety-action.service';
import {
  intentConflict,
  versionConflict,
} from './counseling-case-notes.helper';

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
const actor = { tenantId: 't1', actorId: 'a1' };
const dto = {
  intent_id: 'i1',
  base_version: 1,
  text: 'x',
  actions: [],
  summary: 'x',
  category: 'x',
  action: 'x',
  reason_code: 'x',
  notes: 'x',
  priority: 'x',
  ownership: 'x',
} as never;

type Case = {
  name: string;
  build: () => {
    run: () => Promise<unknown>;
    writer: jest.Mock;
    restore: () => void;
  };
  conflict: () => Error;
};

const spy = (svc: object, method: string) =>
  jest.spyOn(svc as never, method as never) as unknown as jest.Mock;

const cases: Case[] = [
  {
    name: 'case open',
    conflict: versionConflict,
    build: () => {
      const svc = new CounselingCaseOpenService(
        {} as never,
        {} as never,
        {} as never,
      );
      const writer = spy(svc, 'writeOpen');
      return {
        run: () => svc.openCase(actor, 'ref-1', dto),
        writer,
        restore: () => writer.mockRestore(),
      };
    },
  },
  {
    name: 'support plan upsert',
    conflict: versionConflict,
    build: () => {
      const svc = new CounselingSupportPlanService(
        {} as never,
        {} as never,
        {} as never,
        {} as never,
      );
      const writer = spy(svc, 'writePlan');
      return {
        run: () => svc.upsertPlan(actor, 'case-1', dto),
        writer,
        restore: () => writer.mockRestore(),
      };
    },
  },
  {
    name: 'safety action',
    conflict: intentConflict,
    build: () => {
      const svc = new CounselingSafetyActionService(
        {} as never,
        {} as never,
        {} as never,
      );
      const writer = spy(svc, 'write');
      return {
        run: () => svc.record(actor, 'case-1', dto),
        writer,
        restore: () => writer.mockRestore(),
      };
    },
  },
];

describe.each(cases)('counseling write retry: $name', ({ build, conflict }) => {
  it('returns the first write when there is no race', async () => {
    const { run, writer, restore } = build();
    writer.mockResolvedValue('ok');
    await expect(run()).resolves.toBe('ok');
    expect(writer).toHaveBeenCalledTimes(1);
    restore();
  });

  it('replays once after a unique violation', async () => {
    const { run, writer, restore } = build();
    writer.mockRejectedValueOnce(unique()).mockResolvedValueOnce('winner');
    await expect(run()).resolves.toBe('winner');
    expect(writer).toHaveBeenCalledTimes(2);
    restore();
  });

  it('reports the documented conflict when the retry loses again', async () => {
    const { run, writer, restore } = build();
    writer.mockRejectedValue(unique());
    await expect(run()).rejects.toMatchObject({ message: conflict().message });
    restore();
  });

  it('does not mask non-unique failures on either attempt', async () => {
    const boom = new Error('db down');
    const first = build();
    first.writer.mockRejectedValue(boom);
    await expect(first.run()).rejects.toBe(boom);
    expect(first.writer).toHaveBeenCalledTimes(1);
    first.restore();
    const second = build();
    second.writer.mockRejectedValueOnce(unique()).mockRejectedValueOnce(boom);
    await expect(second.run()).rejects.toBe(boom);
    second.restore();
  });
});
