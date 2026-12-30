import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LMS_FORUM_CAPABILITY } from '../common/capabilities/lms-forum.capabilities';
import {
  NO_GRANTS,
  REPLY,
  forumRow,
  grantsFor,
  prismaMock,
  replyRow,
  teacher,
} from './lms-forum-model-fixtures.spec-helper';
import {
  applyEndorsement,
  refuseSafeguardingReveal,
} from './lms-forum-endorse.helper';

const codeOf = (e: unknown) => (e as DomainException).code;

describe('US-68.3 a teacher title never endorses or reveals safeguarding', () => {
  it('a teacher without the endorse capability is denied with no state change', async () => {
    const prisma = prismaMock();
    prisma.lms_replies.findFirst.mockResolvedValue(replyRow());
    prisma.lms_topics.findFirst.mockResolvedValue({
      forum_id: 'f',
      moderation_state: 'visible',
    });
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    const err = await applyEndorsement(
      prisma as any,
      NO_GRANTS,
      teacher,
      'endorse',
      REPLY,
      {
        reply_version: 1,
        base_version: 1,
        reason: 'good answer',
        intent_id: 'intent-5001',
      },
    ).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.lms_replies.updateMany).not.toHaveBeenCalled();
  });

  it('holding endorse does not confer safeguarding read, and reveal stays disabled', () => {
    const endorseOnly = grantsFor(LMS_FORUM_CAPABILITY.REPLY_ENDORSE);
    let err: unknown;
    try {
      refuseSafeguardingReveal(endorseOnly, ['teacher']);
    } catch (e) {
      err = e;
    }
    expect(codeOf(err)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect((err as DomainException).details).toEqual({
      capability: LMS_FORUM_CAPABILITY.SAFEGUARDING_READ,
    });
    const withCap = grantsFor(LMS_FORUM_CAPABILITY.SAFEGUARDING_READ);
    try {
      refuseSafeguardingReveal(withCap, ['teacher']);
    } catch (e) {
      err = e;
    }
    expect((err as DomainException).details).toEqual(
      expect.objectContaining({ disabled: true }),
    );
  });

  it('every forum capability is distinct and none is granted by default', () => {
    const values = Object.values(LMS_FORUM_CAPABILITY);
    expect(new Set(values).size).toBe(values.length);
    for (const cap of values) expect(NO_GRANTS[cap]).toEqual([]);
  });
});
