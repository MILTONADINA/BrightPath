import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { RolesGuard } from '../../auth/roles.guard';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import {
  CONDUCT_OFFLINE_DRAFT_MAX_ITEMS,
  CONDUCT_OFFLINE_DRAFT_NARRATIVE_MAX,
  ConductOfflineDraftValidateDto,
} from '../dto/conduct-offline-draft.dto';
import { ConductOfflineDraftController } from './conduct-offline-draft.controller';
import { ConductOfflineDraftService } from './conduct-offline-draft.service';

/**
 * FR-018 (BP-BLUEPRINT-0747-001), server half: the durable intent is bounded
 * in bytes as well as items (byte/item exhaustion is refused by the real
 * global pipe without echoing the oversized report), the route is
 * authenticated and role-guarded, and the stateless validator carries nothing
 * of one principal's drafts into another principal's answer (user switch).
 * Device encryption, emergency routing and purge are native-client behaviour.
 */
const INTENT_A = '00000000-0000-4000-8000-0000000000c1';
const INTENT_B = '00000000-0000-4000-8000-0000000000c2';
const LEARNER_A = '00000000-0000-4000-8000-0000000000c3';
const NOW = new Date('2026-11-12T08:00:00Z');

function draft(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENT_A,
    narrative: 'Learner reported a threat near the library',
    occurredAt: '2026-11-12T07:00:00Z',
    reportedAt: '2026-11-12T07:30:00Z',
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

describe('FR-018 offline draft bounded intent, guard and user switch', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  it('BP-BLUEPRINT-0747-001 FR-018 NOT_PROVEN (device-loss purge is itself NOT_PROVEN in apps/flutter conduct_draft_triggers_fr018_test.dart) (server half; device half proven in apps/flutter conduct_draft_*_test.dart) refuses byte and item exhaustion without echoing the report, guards the route and leaks nothing across a user switch', async () => {
    const oversized = `DANGER-${'x'.repeat(CONDUCT_OFFLINE_DRAFT_NARRATIVE_MAX)}`;
    const tooLong = await rejection({
      items: [draft({ narrative: oversized })],
    });
    expect(tooLong).toBeDefined();
    expect(JSON.stringify(tooLong)).not.toContain('DANGER-');
    const atLimit = 'y'.repeat(CONDUCT_OFFLINE_DRAFT_NARRATIVE_MAX);
    expect(
      await rejection({ items: [draft({ narrative: atLimit })] }),
    ).toBeUndefined();

    const contact = `CONTACT-${'z'.repeat(200)}`;
    const contactError = await rejection({
      items: [draft({ reporterContact: contact })],
    });
    expect(contactError).toBeDefined();
    expect(JSON.stringify(contactError)).not.toContain('CONTACT-');

    const full = Array.from(
      { length: CONDUCT_OFFLINE_DRAFT_MAX_ITEMS },
      (_, i) =>
        draft({
          intent_id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
        }),
    );
    expect(await rejection({ items: full })).toBeUndefined();
    expect(
      await rejection({ items: [...full, draft({ intent_id: INTENT_B })] }),
    ).toBeDefined();

    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      ConductOfflineDraftController,
    ) as unknown[];
    expect(guards).toEqual([SupabaseGuard, RolesGuard]);
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        ConductOfflineDraftController.prototype.validate,
      ),
    ).toEqual([...DISCIPLINE_READ_ROLES]);

    const service = new ConductOfflineDraftService();
    const first = service.validate(
      (await pipe.transform(
        { items: [draft({ studentRef: LEARNER_A }), draft()] },
        metadata,
      )) as ConductOfflineDraftValidateDto,
      NOW,
    );
    expect(first.results.map((r) => r.issues)).toEqual([
      ['DUPLICATE_INTENT_IN_BATCH'],
      ['DUPLICATE_INTENT_IN_BATCH'],
    ]);
    const second = service.validate(
      (await pipe.transform(
        { items: [draft({ narrative: 'Other principal draft' })] },
        metadata,
      )) as ConductOfflineDraftValidateDto,
      NOW,
    );
    expect(second).toEqual({
      results: [{ intent_id: INTENT_A, valid: true, issues: [] }],
      submitted: false,
    });
    expect(JSON.stringify(second)).not.toContain(LEARNER_A);
  });
});
