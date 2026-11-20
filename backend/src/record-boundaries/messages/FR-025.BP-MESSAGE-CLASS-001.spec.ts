import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorCode } from '../../common/errors/error-codes';
import { RecordBoundariesMessageClassSendDto } from './dto/record-boundaries-messages-send.dto';
import { deriveClassAudience } from './message-class-audience.helper';
import { RecordBoundariesMessageClassService } from './record-boundaries-message-class.service';

const T = '00000000-0000-4000-8000-00000000000a';
const O = '00000000-0000-4000-8000-0000000000b1';
const C = '00000000-0000-4000-8000-0000000000c1';
const INTENT = '00000000-0000-4000-8000-0000000000e1';
const scope = { tenantId: T, organizationId: O, classId: C };
const row = (over: Record<string, unknown>) => ({
  guardian_id: 'g',
  user_id: 'u',
  same_school: true,
  has_parent_role: true,
  has_profile: true,
  ...over,
});

describe('BP-MESSAGE-CLASS-001 FR-025 a class message goes to a server-derived current audience that no caller input can expand', () => {
  it('BP-MESSAGE-CLASS-001 FR-025: a caller-supplied parent list, recipient role or emergency priority is rejected by the DTO', async () => {
    const dto = plainToInstance(RecordBoundariesMessageClassSendDto, {
      intent_id: INTENT,
      class_id: C,
      body: 'Trip cancelled',
      parent_ids: ['00000000-0000-4000-8000-000000000999'],
      recipient_role: 'admin',
      priority: 'emergency',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'parent_ids',
      'priority',
      'recipient_role',
    ]);
  });

  it('BP-MESSAGE-CLASS-001 FR-025: only current same-school guardians with an account and parent role are recipients and each exclusion is counted by reason', async () => {
    const db = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          row({ guardian_id: 'g1', user_id: 'u1' }),
          row({ guardian_id: 'g2', user_id: null }),
          row({ guardian_id: 'g3', user_id: 'u3', same_school: false }),
          row({ guardian_id: 'g4', user_id: 'u4', has_parent_role: false }),
          row({ guardian_id: 'g5', user_id: 'u1' }),
        ]),
    };
    const plan = await deriveClassAudience(db as never, scope);
    expect(plan.recipientUserIds).toEqual(['u1']);
    expect(plan.exclusionCounts).toEqual({
      no_account: 1,
      cross_school_learner: 1,
      no_parent_role_in_school: 1,
    });
    expect([plan.estimatedCount, plan.excludedCount]).toEqual([4, 3]);
  });

  it('BP-MESSAGE-CLASS-001 FR-025: an empty or oversized derived audience is refused, never truncated', async () => {
    await expect(
      deriveClassAudience(
        {
          $queryRaw: jest.fn().mockResolvedValue([row({ user_id: null })]),
        } as never,
        scope,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.MESSAGE_AUDIENCE_EMPTY });
    const many = Array.from({ length: 1001 }, (_, i) =>
      row({ guardian_id: `g${i}`, user_id: `u${i}` }),
    );
    await expect(
      deriveClassAudience(
        { $queryRaw: jest.fn().mockResolvedValue(many) } as never,
        scope,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.MESSAGE_AUDIENCE_SIZE_EXCEEDED });
  });

  it('BP-MESSAGE-CLASS-001 FR-025: an ungranted caller is refused before any class read', () => {
    const prisma = { classes: { findFirst: jest.fn() } };
    const service = new RecordBoundariesMessageClassService(
      prisma as never,
      { resume: jest.fn() } as never,
    );
    let caught: unknown;
    try {
      void service.send('actor', T, ['teacher'], {
        intent_id: INTENT,
        class_id: C,
        body: 'x',
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({
      code: ErrorCode.MESSAGE_AUDIENCE_NOT_APPROVED,
    });
    expect(prisma.classes.findFirst).not.toHaveBeenCalled();
  });
});
