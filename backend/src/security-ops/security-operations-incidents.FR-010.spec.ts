import { randomUUID } from 'node:crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TRACKED_ITEMS } from '../common/graph-security-operations-incidents-policy-helper';
import { PrivacyIncidentItemDto } from './dto/security-operations-incidents.dto';
import {
  HANDLER,
  NOW,
  privacyIncidentWorld,
} from './testing/privacy-incident-world';
import { refusalOf } from './testing/privacy-incident-refusal';

describe('FR-010 every tracked item is independent and keeps the incident open', () => {
  it.each([...TRACKED_ITEMS])(
    'FR-010 closure with only %s unresolved is refused naming exactly that item',
    async (left) => {
      const w = await privacyIncidentWorld();
      await w.toCorrection([left]);
      const r = await refusalOf(
        w.helper.transition(
          HANDLER,
          w.id,
          { intent_id: randomUUID(), to: 'CLOSED', baseVersion: w.version() },
          'close',
          NOW,
        ),
      );
      expect(r.details).toMatchObject({
        refusal: 'INCIDENT_NOT_CLOSABLE',
        unresolvedItems: [left],
      });
      expect(await w.helper.get(HANDLER, w.id, NOW)).toMatchObject({
        state: 'CORRECTION',
        open: true,
        unresolvedItems: [left],
      });
    },
  );

  it('FR-010 a CHANGED item reopens visibility; a lawful exception needs its reference and then closes', async () => {
    const w = await privacyIncidentWorld();
    await w.toCorrection(['exercise']);
    const noRef = await validate(
      plainToInstance(PrivacyIncidentItemDto, {
        intent_id: randomUUID(),
        item: 'exercise',
        status: 'LAWFULLY_EXCEPTED',
        baseVersion: 1,
      }),
    );
    expect(noRef.some((e) => e.property === 'exception_ref')).toBe(true);
    w.sync(
      await w.helper.setItem(
        HANDLER,
        w.id,
        {
          intent_id: randomUUID(),
          item: 'exercise',
          status: 'LAWFULLY_EXCEPTED',
          exception_ref: 'counsel://exercise-waiver',
          baseVersion: w.version(),
        },
        'ex',
        NOW,
      ),
    );
    const closed = await w.helper.transition(
      HANDLER,
      w.id,
      { intent_id: randomUUID(), to: 'CLOSED', baseVersion: w.version() },
      'close',
      NOW,
    );
    expect(closed).toMatchObject({
      state: 'CLOSED',
      open: false,
      unresolvedItems: [],
    });
  });

  it('FR-010 a resolved item changed again keeps the incident open', async () => {
    const w = await privacyIncidentWorld();
    await w.toCorrection();
    w.sync(
      await w.helper.setItem(
        HANDLER,
        w.id,
        {
          intent_id: randomUUID(),
          item: 'scope',
          status: 'CHANGED',
          baseVersion: w.version(),
        },
        'chg',
        NOW,
      ),
    );
    const view = await w.helper.get(HANDLER, w.id, NOW);
    expect(view).toMatchObject({
      open: true,
      unresolvedItems: ['scope'],
      scopeUncertain: true,
    });
  });
});
