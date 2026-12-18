import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { ConductOfflineDraftValidateDto } from '../dto/conduct-offline-draft.dto';
import { ConductOfflineDraftController } from './conduct-offline-draft.controller';
import { ConductOfflineDraftService } from './conduct-offline-draft.service';

/**
 * FR-018 (BP-BLUEPRINT-0747-001), server half, through the real global
 * validation pipe and the real controller/service: a draft can never claim its
 * own principal/tenant/school partition or an outcome, the answer is never a
 * submission, and no protected report content is echoed back. The encrypted
 * device partition, the emergency-routing prompt and the purge on logout/user
 * switch/revocation/custody change/device loss are native-client behaviour
 * (apps/flutter) and are not provable from the backend.
 */
const INTENT = '00000000-0000-4000-8000-0000000000b1';
const LEARNER = '00000000-0000-4000-8000-0000000000b2';
const NARRATIVE = 'Learner threatened at the dormitory';
const CONTACT = 'house parent phone';

function draft(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENT,
    narrative: NARRATIVE,
    occurredAt: '2026-11-12T07:00:00Z',
    reportedAt: '2026-11-12T07:30:00Z',
    studentRef: LEARNER,
    reporterContact: CONTACT,
    ...overrides,
  };
}

const pipe = new BrightPathValidationPipe();
const metadata = {
  type: 'body' as const,
  metatype: ConductOfflineDraftValidateDto,
};

async function rejection(body: unknown): Promise<unknown> {
  try {
    await pipe.transform(body, metadata);
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('FR-018 offline draft partition and truthful state (global pipe)', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  it('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge is itself NOT_PROVEN in apps/flutter conduct_draft_triggers_fr018_test.dart) (server half; device half proven in apps/flutter conduct_draft_*_test.dart) refuses client-claimed partition or outcome fields through the global pipe, answers submitted=false and never echoes protected report content', async () => {
    for (const field of [
      'tenant_id',
      'school_id',
      'schoolId',
      'organization_id',
      'principal_id',
      'user_id',
      'role',
      'status',
      'finding',
      'sanction',
    ]) {
      const error = await rejection({
        items: [draft({ [field]: LEARNER })],
      });
      expect(error).toBeDefined();
      expect(JSON.stringify(error)).not.toContain(NARRATIVE);
      expect(JSON.stringify(error)).not.toContain(CONTACT);
    }
    expect(
      await rejection({ items: [draft()], tenant_id: LEARNER }),
    ).toBeDefined();

    const dto = (await pipe.transform(
      { items: [draft()] },
      metadata,
    )) as ConductOfflineDraftValidateDto;
    expect(dto).toBeInstanceOf(ConductOfflineDraftValidateDto);

    const controller = new ConductOfflineDraftController(
      new ConductOfflineDraftService(),
    );
    const answer = controller.validate(dto);
    expect(answer).toEqual({
      results: [{ intent_id: INTENT, valid: true, issues: [] }],
      submitted: false,
    });
    const text = JSON.stringify(answer);
    for (const secret of [NARRATIVE, CONTACT, LEARNER]) {
      expect(text).not.toContain(secret);
    }
  });
});
