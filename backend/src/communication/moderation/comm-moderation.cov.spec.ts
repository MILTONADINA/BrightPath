import { CommModerationController } from './comm-moderation.controller';
import { CommModerationCaseListService } from './comm-moderation-case-list.service';
import { recheckRemedy } from './comm-moderation-remedy-check.helper';
import {
  RESTRICTION_ENFORCE_CAP,
  findRestrictedMessageIds,
} from './comm-moderation-restriction-enforce.helper';

jest.mock('./comm-moderation-case-list.helper', () => ({
  listModerationCases: jest.fn().mockResolvedValue({ data: [] }),
}));
import { listModerationCases } from './comm-moderation-case-list.helper';

describe('CommModerationController', () => {
  const svc = {
    decide: jest.fn().mockResolvedValue('d'),
    appeal: jest.fn().mockResolvedValue('a'),
    resolveAppeal: jest.fn().mockResolvedValue('r'),
  };
  const controller = new CommModerationController(svc as never);
  const req = { user: { tenant_id: 't1', sub: 'u1' } } as never;

  it('forwards decision, appeal and appeal outcome with tenant and actor', async () => {
    const dto = { reason: 'x' } as never;
    await expect(controller.decide('r1', dto, req)).resolves.toBe('d');
    await expect(controller.appeal('r1', dto, req)).resolves.toBe('a');
    await expect(controller.resolveAppeal('r1', dto, req)).resolves.toBe('r');
    expect(svc.decide).toHaveBeenCalledWith(
      't1',
      'u1',
      'r1',
      dto,
      undefined,
      null,
    );
    expect(svc.appeal).toHaveBeenCalledWith('t1', 'u1', 'r1', dto);
    expect(svc.resolveAppeal).toHaveBeenCalledWith(
      't1',
      'u1',
      'r1',
      dto,
      undefined,
      null,
    );
  });
});

describe('CommModerationCaseListService', () => {
  it('delegates to the case list helper with its collaborators', async () => {
    const prisma = {} as never;
    const grants = {} as never;
    const service = new CommModerationCaseListService(prisma, grants);
    const query = { limit: 5 } as never;
    await expect(service.list('t1', 'u1', query)).resolves.toEqual({
      data: [],
    });
    expect(listModerationCases).toHaveBeenCalledWith(
      prisma,
      grants,
      't1',
      'u1',
      query,
    );
  });
});

describe('recheckRemedy edge outcomes', () => {
  const found = { target: { messageId: 'm1' } } as never;

  it('an unknown remedy kind is not in the case', async () => {
    await expect(
      recheckRemedy(
        {} as never,
        't1',
        found,
        { kind: 'mystery', target_ref: 'x' } as never,
        new Date(),
      ),
    ).resolves.toBe('not_restored_not_in_case');
  });

  it('a relationship with a different purpose or none is not in the case', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        purpose: 'other',
        person_ref: 'p',
        state: 'established',
      });
    const tx = { comm_recipient_relationships: { findFirst } };
    const remedy = {
      kind: 'recipient_relationship',
      target_ref: 'l1',
      purpose: 'guardian_messaging',
    } as never;
    await expect(
      recheckRemedy(tx as never, 't1', found, remedy, new Date()),
    ).resolves.toBe('not_restored_not_in_case');
    await expect(
      recheckRemedy(tx as never, 't1', found, remedy, new Date()),
    ).resolves.toBe('not_restored_not_in_case');
    expect(findFirst.mock.calls[0][0].where).toEqual({
      id: 'l1',
      tenant_id: 't1',
    });
  });
});

describe('findRestrictedMessageIds bounds', () => {
  it('reports every id restricted and incomplete when the id list exceeds the cap', async () => {
    const ids = Array.from(
      { length: RESTRICTION_ENFORCE_CAP + 1 },
      (_, i) => `m${i}`,
    );
    const findMany = jest.fn();
    const out = await findRestrictedMessageIds(
      { comm_moderation_restrictions: { findMany } } as never,
      't1',
      ids,
      new Date(),
    );
    expect(out.complete).toBe(false);
    expect(out.restricted.size).toBe(ids.length);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('reports incomplete when the restriction lookup overflows the cap', async () => {
    const rows = Array.from(
      { length: RESTRICTION_ENFORCE_CAP + 1 },
      (_, i) => ({ report_id: 'r', step_id: `s${i}`, message_id: 'm1' }),
    );
    const findMany = jest.fn().mockResolvedValue(rows);
    const out = await findRestrictedMessageIds(
      { comm_moderation_restrictions: { findMany } } as never,
      't1',
      ['m1', 'm2'],
      new Date(),
    );
    expect(out.complete).toBe(false);
    expect([...out.restricted].sort()).toEqual(['m1', 'm2']);
    expect(findMany.mock.calls[0][0].where.tenant_id).toBe('t1');
  });
});
